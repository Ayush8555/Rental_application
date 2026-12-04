import { randomUUID } from 'node:crypto';
import { AGREEMENT_VERSION } from '../src/modules/rental-agreement.ts';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { runRentalReminders, suggestRent } from '../src/modules/rentals.ts';
import { runRetention } from '../src/jobs/handlers.ts';
import { DAY_MS, istDay } from '../src/lib/time.ts';
import { closeCtx, login, makeListing, resetDb, seedBasics, setupCtx, type Ctx, type Session } from './helpers.ts';

let ctx: Ctx;
let base: Awaited<ReturnType<typeof seedBasics>>;
beforeAll(async () => {
  ctx = await setupCtx();
});
afterAll(async () => closeCtx(ctx));
beforeEach(async () => {
  await resetDb(ctx.deps);
  base = await seedBasics(ctx.deps);
});

/** A date n days from today (India time), as YYYY-MM-DD. */
const d = (n: number) => istDay(new Date(Date.now() + n * DAY_MS));

async function setup() {
  const owner = await login(ctx);
  const seeker = await login(ctx);
  const stranger = await login(ctx);
  await ctx.deps.db.user.update({ where: { id: owner.userId }, data: { name: 'Rahul Srivastava' } });
  await ctx.deps.db.user.update({ where: { id: seeker.userId }, data: { name: 'Sneha Kapoor' } });
  const listing = await makeListing(ctx.deps, owner.userId, { cityId: base.city.id, areaId: base.area.id, categoryId: base.cameras.id });
  await ctx.deps.db.listing.update({ where: { id: listing.id }, data: { rentDayPaise: 60_000, rentWeekPaise: 350_000, rentMonthPaise: null, depositPaise: 300_000 } });
  const chat = (await ctx.http().post('/chats').set(seeker.auth).send({ listingId: listing.id })).body;
  return { owner, seeker, stranger, listing, chatId: chat.id as string };
}

const propose = (s: Session, chatId: string, body: Record<string, unknown>) => ctx.http().post(`/chats/${chatId}/rentals`).set(s.auth).send(body);
const AGREE = { agree: true, agreementVersion: AGREEMENT_VERSION };
const act = (s: Session, id: string, what: string, body: Record<string, unknown> = what === 'confirm' ? AGREE : {}) => ctx.http().post(`/rentals/${id}/${what}`).set(s.auth).send(body);

/** Noon in India today, so reminder runs are never inside the 9 pm to 9 am quiet hours. */
const noonIst = () => new Date(`${d(0)}T06:30:00.000Z`);
const handover = async (owner: Session, id: string) => act(owner, id, 'handover', { photoIds: [await photo(owner.userId), await photo(owner.userId)] });
const giveBack = (owner: Session, id: string, extra: Record<string, unknown> = {}) => act(owner, id, 'return', { condition: 'OK', depositReturned: true, ...extra });

async function photo(userId: string) {
  const id = randomUUID();
  await ctx.deps.db.upload.create({ data: { id, userId, purpose: 'handover', rawKey: `raw/handover/${id}`, finalKey: `handover/${id}.webp`, status: 'READY', expiresAt: new Date(Date.now() + DAY_MS) } });
  return id;
}

describe('rent suggestion', () => {
  it('uses the cheapest mix of the owner’s own rates', () => {
    const l = { rentDayPaise: 60_000, rentWeekPaise: 350_000, rentMonthPaise: null };
    expect(suggestRent(l, 1)).toBe(60_000);
    expect(suggestRent(l, 3)).toBe(180_000);
    expect(suggestRent(l, 6)).toBe(350_000); // a week is cheaper than 6 days
    expect(suggestRent(l, 9)).toBe(470_000); // 1 week + 2 days
    expect(suggestRent({ rentDayPaise: null, rentWeekPaise: null, rentMonthPaise: 1_200_000 }, 30)).toBe(1_200_000);
  });
});

describe('rentals in a chat', () => {
  it('owner proposes, seeker confirms; the dates are then blocked for everyone', async () => {
    const { owner, seeker, stranger, listing, chatId } = await setup();
    // Only the owner sends dates; a stranger cannot see the chat at all.
    expect((await propose(seeker, chatId, { startDate: d(2), endDate: d(4) })).body.error.code).toBe('OWNER_ONLY');
    expect((await propose(stranger, chatId, { startDate: d(2), endDate: d(4) })).status).toBe(404);

    const p = await propose(owner, chatId, { startDate: d(2), endDate: d(4) });
    expect(p.status).toBe(200);
    // Rent worked out on the server from the listing: 3 days x 600.
    expect(p.body).toMatchObject({ status: 'PROPOSED', days: 3, rentPaise: 180_000, depositPaise: 300_000, role: 'owner', otherName: 'Sneha' });
    expect(p.body.can).toMatchObject({ confirm: false, cancel: true });

    expect((await act(owner, p.body.id, 'confirm')).body.error.code).toBe('SEEKER_ONLY');
    expect((await act(stranger, p.body.id, 'confirm')).status).toBe(404);
    const c = await act(seeker, p.body.id, 'confirm');
    expect(c.body.status).toBe('CONFIRMED');
    expect((await act(seeker, p.body.id, 'confirm')).body.error.code).toBe('BAD_STATE');

    const booked = await ctx.http().get(`/listings/${listing.id}/booked`);
    expect(booked.body.items).toEqual([{ startDate: d(2), endDate: d(4), kind: 'BOOKED' }]);
    expect(JSON.stringify(booked.body)).not.toContain(seeker.userId);

    // Another seeker cannot get overlapping dates.
    const other = await login(ctx);
    const chat2 = (await ctx.http().post('/chats').set(other.auth).send({ listingId: listing.id })).body.id;
    const clash = await propose(owner, chat2, { startDate: d(4), endDate: d(6) });
    expect(clash.status).toBe(409);
    expect(clash.body.error.code).toBe('DATES_TAKEN');
    expect((await propose(owner, chat2, { startDate: d(5), endDate: d(6) })).status).toBe(200);
  });

  it('two overlapping proposals: confirming both at once lets only one through', async () => {
    const { owner, seeker, listing, chatId } = await setup();
    const other = await login(ctx);
    const chat2 = (await ctx.http().post('/chats').set(other.auth).send({ listingId: listing.id })).body.id;
    const a = (await propose(owner, chatId, { startDate: d(3), endDate: d(5) })).body.id;
    const b = (await propose(owner, chat2, { startDate: d(4), endDate: d(7) })).body.id;
    const [ra, rb] = await Promise.all([act(seeker, a, 'confirm'), act(other, b, 'confirm')]);
    expect([ra.status, rb.status].sort()).toEqual([200, 409]);
    expect(await ctx.deps.db.rental.count({ where: { status: 'CONFIRMED' } })).toBe(1);
  });

  it('refuses bad dates, odd amounts, unknown fields and numbers in the note', async () => {
    const { owner, chatId } = await setup();
    for (const [body, code] of [
      [{ startDate: d(-1), endDate: d(1) }, 'BAD_DATES'],
      [{ startDate: d(3), endDate: d(2) }, 'BAD_DATES'],
      [{ startDate: d(1), endDate: d(95) }, 'BAD_DATES'],
      [{ startDate: d(200), endDate: d(201) }, 'BAD_DATES'],
      [{ startDate: '2027-02-30', endDate: '2027-03-02' }, 'BAD_DATES'],
      [{ startDate: d(1), endDate: d(2), rentPaise: 12_345 }, 'BAD_AMOUNT'],
      [{ startDate: d(1), endDate: d(2), note: 'call 98765 43210 for pickup' }, 'PHONE_NOT_ALLOWED'],
    ] as const) {
      const r = await propose(owner, chatId, body);
      expect(r.status, JSON.stringify(body)).toBe(400);
      expect(r.body.error.code).toBe(code);
    }
    expect((await propose(owner, chatId, { startDate: d(1), endDate: d(2), ownerId: owner.userId })).status).toBe(400);
    // A new proposal replaces the one still waiting.
    await propose(owner, chatId, { startDate: d(1), endDate: d(2), rentPaise: 100_000, note: 'Pick up from the gate' });
    await propose(owner, chatId, { startDate: d(3), endDate: d(4) });
    const list = await ctx.http().get(`/chats/${chatId}/rentals`).set(owner.auth);
    expect(list.body.items.map((r: { status: string }) => r.status)).toEqual(['PROPOSED', 'CANCELLED']);
  });

  it('decline and cancel follow the rules, and cancelling frees the dates', async () => {
    const { owner, seeker, listing, chatId } = await setup();
    const p1 = (await propose(owner, chatId, { startDate: d(2), endDate: d(3) })).body.id;
    expect((await act(seeker, p1, 'cancel')).body.error.code).toBe('BAD_STATE'); // seeker declines a proposal, not cancels
    expect((await act(seeker, p1, 'decline')).body.status).toBe('DECLINED');
    const p2 = (await propose(owner, chatId, { startDate: d(2), endDate: d(3) })).body.id;
    await act(seeker, p2, 'confirm');
    expect((await act(seeker, p2, 'cancel')).body.status).toBe('CANCELLED');
    expect((await ctx.http().get(`/listings/${listing.id}/booked`)).body.items).toEqual([]);
  });

  it('handover and return with private photos, then a rating each way', async () => {
    const { owner, seeker, stranger, chatId } = await setup();
    const far = (await propose(owner, chatId, { startDate: d(5), endDate: d(6) })).body.id;
    await act(seeker, far, 'confirm');
    expect((await act(owner, far, 'handover', { photoIds: [await photo(owner.userId)] })).body.error.code).toBe('VALIDATION'); // 2 photos needed
    expect((await handover(owner, far)).body.error.code).toBe('TOO_EARLY');
    await act(owner, far, 'cancel');

    const id = (await propose(owner, chatId, { startDate: d(0), endDate: d(2) })).body.id;
    await act(seeker, id, 'confirm');
    expect((await act(seeker, id, 'handover', { photoIds: [randomUUID(), randomUUID()] })).body.error.code).toBe('OWNER_ONLY');
    // Someone else's upload cannot be attached.
    const foreign = await photo(seeker.userId);
    expect((await act(owner, id, 'handover', { photoIds: [foreign, await photo(owner.userId)] })).status).toBe(400);
    const p1 = await photo(owner.userId);
    const h = await act(owner, id, 'handover', { note: 'Lens cap and charger included', photoIds: [p1, await photo(owner.userId)] });
    expect(h.body.status).toBe('ACTIVE');
    expect(h.body.handoverPhotos).toHaveLength(2);
    expect(h.body.handoverPhotos[0]).toContain('sig=');
    // The same photo cannot be used twice.
    expect((await giveBack(owner, id, { photoIds: [p1] })).body.error.code).toBe('UPLOAD_USED');
    expect((await ctx.http().get(`/rentals/${id}`).set(stranger.auth)).status).toBe(404);

    expect((await act(seeker, id, 'review', { rating: 5 })).body.error.code).toBe('NOT_RETURNED');
    const r = await giveBack(owner, id, { note: 'All fine', photoIds: [await photo(owner.userId)] });
    expect(r.body).toMatchObject({ status: 'RETURNED', can: { review: true } });

    expect((await act(seeker, id, 'review', { rating: 6 })).status).toBe(400);
    expect((await act(seeker, id, 'review', { rating: 5, text: 'whatsapp me 9876543210' })).body.error.code).toBe('PHONE_NOT_ALLOWED');
    const rv = await act(seeker, id, 'review', { rating: 5, text: 'Great camera, <b>very</b> kind owner' });
    expect(rv.body).toMatchObject({ myReview: { rating: 5, text: 'Great camera, very kind owner' }, can: { review: false } });
    expect((await act(seeker, id, 'review', { rating: 1 })).body.error.code).toBe('ALREADY_REVIEWED');
    await act(owner, id, 'review', { rating: 4, text: 'Returned on time' });

    const pub = await ctx.http().get(`/users/${owner.userId}/reviews`);
    expect(pub.body).toMatchObject({ firstName: 'Rahul', rating: { avg: 5, count: 1 } });
    expect(pub.body.items[0]).toMatchObject({ rating: 5, author: 'Sneha', asRenter: true });
    expect(JSON.stringify(pub.body)).not.toContain(seeker.phone.slice(3));
    // Shown on the item and in the chat too.
    const item = await ctx.http().get(`/listings/${(await ctx.deps.db.rental.findUniqueOrThrow({ where: { id } })).listingId}`);
    expect(item.body.owner.rating).toEqual({ avg: 5, count: 1 });
    expect((await ctx.http().get(`/chats/${chatId}`).set(seeker.auth)).body.other.rating).toEqual({ avg: 5, count: 1 });
  });

  it('ratings close 30 days after the return', async () => {
    const { owner, seeker, chatId } = await setup();
    const id = (await propose(owner, chatId, { startDate: d(0), endDate: d(1) })).body.id;
    await act(seeker, id, 'confirm');
    await handover(owner, id);
    await giveBack(owner, id);
    await ctx.deps.db.rental.update({ where: { id }, data: { returnedAt: new Date(Date.now() - 31 * DAY_MS) } });
    expect((await act(seeker, id, 'review', { rating: 4 })).body.error.code).toBe('REVIEW_CLOSED');
  });

  it('reminders go out once each, and stale proposals expire', async () => {
    const { owner, seeker, chatId } = await setup();
    const id = (await propose(owner, chatId, { startDate: d(1), endDate: d(2) })).body.id;
    await act(seeker, id, 'confirm');
    await runRentalReminders(ctx.deps, noonIst());
    await runRentalReminders(ctx.deps, noonIst());
    expect(await ctx.deps.db.notification.count({ where: { type: 'REMIND_START' } })).toBe(2); // owner + seeker, once

    await ctx.deps.db.rental.update({ where: { id }, data: { status: 'ACTIVE', startDate: new Date(`${d(-3)}T00:00:00Z`), endDate: new Date(`${d(-1)}T00:00:00Z`) } });
    await runRentalReminders(ctx.deps, noonIst());
    await runRentalReminders(ctx.deps, noonIst());
    const late = await ctx.deps.db.notification.findMany({ where: { type: 'REMIND_LATE' } });
    expect(late).toHaveLength(2);
    expect(late[0]!.data).toMatchObject({ rentalId: id, chatId });

    const other = await login(ctx);
    const l2 = await makeListing(ctx.deps, owner.userId, { cityId: base.city.id, areaId: base.area.id, categoryId: base.cameras.id });
    const chat2 = (await ctx.http().post('/chats').set(other.auth).send({ listingId: l2.id })).body.id;
    const p = (await propose(owner, chat2, { startDate: d(10), endDate: d(11) })).body.id;
    await ctx.deps.db.rental.update({ where: { id: p }, data: { proposedAt: new Date(Date.now() - 4 * DAY_MS) } });
    await runRentalReminders(ctx.deps, noonIst());
    expect((await ctx.deps.db.rental.findUniqueOrThrow({ where: { id: p } })).status).toBe('EXPIRED');
  });

  it('ratings outlive the chat: deleting an old chat keeps the rental and review', async () => {
    const { owner, seeker, chatId } = await setup();
    await ctx.http().post(`/chats/${chatId}/messages`).set(seeker.auth).send({ clientId: randomUUID(), text: 'hello' });
    const id = (await propose(owner, chatId, { startDate: d(0), endDate: d(1) })).body.id;
    await act(seeker, id, 'confirm');
    await handover(owner, id);
    await giveBack(owner, id);
    await act(seeker, id, 'review', { rating: 4 });
    await runRetention(ctx.deps, new Date(Date.now() + 181 * DAY_MS));
    expect(await ctx.deps.db.chat.count()).toBe(0);
    expect(await ctx.deps.db.review.count()).toBe(1);
    expect((await ctx.deps.db.rental.findUniqueOrThrow({ where: { id } })).chatId).toBeNull();
  });

  it('the WhatsApp button switch reaches the app', async () => {
    expect((await ctx.http().get('/settings/public')).body.features).toEqual({ whatsappButton: true, paidPlans: false });
  });
});

describe('booking request from the item page', () => {
  const book = (s: Session, chatId: string, body: Record<string, unknown>) => ctx.http().post(`/chats/${chatId}/booking-request`).set(s.auth).send({ clientId: randomUUID(), ...body });

  it('seeker asks with dates; the server writes the rent; the owner sees the dates in the chat', async () => {
    const { owner, seeker, stranger, chatId } = await setup();
    const r = await book(seeker, chatId, { startDate: d(2), endDate: d(4) });
    expect(r.status).toBe(200);
    expect(r.body.mine).toBe(true);
    // 3 days at ₹600 a day = ₹1,800, worked out from the listing, plus the deposit.
    expect(r.body.text).toContain('Rent ₹1,800');
    expect(r.body.text).toContain('Deposit ₹3,000');
    const seen = await ctx.http().get(`/chats/${chatId}`).set(owner.auth);
    expect(seen.body.unread).toBe(1);
    expect(seen.body.request).toEqual({ startDate: d(2), endDate: d(4) });
    // The app cannot send its own amount.
    expect((await book(seeker, chatId, { startDate: d(2), endDate: d(4), rentPaise: 1 })).status).toBe(400);
    // Only the seeker books; strangers cannot see the chat.
    expect((await book(owner, chatId, { startDate: d(2), endDate: d(4) })).body.error.code).toBe('SEEKER_ONLY');
    expect((await book(stranger, chatId, { startDate: d(2), endDate: d(4) })).status).toBe(404);
  });

  it('refuses past dates and dates that are already booked', async () => {
    const { owner, seeker, chatId } = await setup();
    expect((await book(seeker, chatId, { startDate: d(-1), endDate: d(1) })).body.error.code).toBe('BAD_DATES');
    const p = await propose(owner, chatId, { startDate: d(5), endDate: d(7) });
    await act(seeker, p.body.id, 'confirm');
    expect((await book(seeker, chatId, { startDate: d(6), endDate: d(8) })).body.error.code).toBe('DATES_TAKEN');
  });
});

describe('item page numbers', () => {
  it('views and chats are shown to the owner only; quotes and rentals done to everyone', async () => {
    const { owner, seeker, listing } = await setup();
    const asSeeker = await ctx.http().get(`/listings/${listing.id}`).set(seeker.auth);
    expect(asSeeker.body.stats).toBeNull();
    expect(asSeeker.body).not.toHaveProperty('viewCount');
    expect(asSeeker.body.quotes).toEqual([{ days: 1, rentPaise: 60_000 }, { days: 3, rentPaise: 180_000 }, { days: 7, rentPaise: 350_000 }]);
    expect(asSeeker.body.owner.rentalsDone).toBe(0);
    const asOwner = await ctx.http().get(`/listings/${listing.id}`).set(owner.auth);
    expect(asOwner.body.stats).toEqual({ views: 1, chats: 1, whatsapp: 0 });
  });
});
