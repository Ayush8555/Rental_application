import { randomUUID } from 'node:crypto';
import { AGREEMENT_VERSION } from '../src/modules/rental-agreement.ts';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { runRentalPhotoPurge, runRentalReminders } from '../src/modules/rentals.ts';
import { runAlertMatch } from '../src/modules/alerts.ts';
import { runReplyStats } from '../src/jobs/handlers.ts';
import { DAY_MS, istDay } from '../src/lib/time.ts';
import { addDays } from '../src/lib/time.ts';
import {
  adminLogin,
  closeCtx,
  giveActivePlan,
  login,
  loginWithProfile,
  makeListing,
  makeUserDirect,
  resetDb,
  seedBasics,
  setReview,
  setupCtx,
  type Ctx,
  type Session,
} from './helpers.ts';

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

const d = (n: number) => istDay(new Date(Date.now() + n * DAY_MS));
/** A time today in India: h:mm IST as a Date. */
const istAt = (h: number, m = 0) => new Date(new Date(`${d(0)}T00:00:00.000Z`).getTime() + (h * 60 + m - 330) * 60_000);
const wait = async (until: () => Promise<boolean>) => {
  for (let i = 0; i < 50; i++) {
    if (await until()) return;
    await new Promise((r) => setTimeout(r, 20));
  }
};

async function photo(userId: string, purpose: 'handover' | 'listing' = 'handover') {
  const id = randomUUID();
  await ctx.deps.db.upload.create({
    data: {
      id, userId, purpose, rawKey: `raw/${purpose}/${id}`, finalKey: `${purpose}/${id}.webp`, status: 'READY', width: 800, height: 600, hash: 'h',
      dhash: randomUUID().replace(/-/g, '').slice(0, 16), expiresAt: new Date(Date.now() + DAY_MS),
    },
  });
  return id;
}

// ==================================================================== recently viewed + similar

describe('recently viewed', () => {
  it('shows my own live views newest first; never anyone else’s; Clear empties it', async () => {
    const owner = await loginWithProfile(ctx, base.city.id, 'Rahul Owner');
    const a = await loginWithProfile(ctx, base.city.id, 'Arjun Seeker');
    const b = await loginWithProfile(ctx, base.city.id, 'Bina Other');
    const items = [];
    for (const t of ['Canon 200D camera kit', 'JBL PartyBox speaker', 'Bosch drill machine']) {
      items.push(await makeListing(ctx.deps, owner.userId, { cityId: base.city.id, areaId: base.area.id, categoryId: base.cameras.id, title: t }));
    }
    for (const l of items) {
      await ctx.http().get(`/listings/${l.id}`).set(a.auth);
      await new Promise((r) => setTimeout(r, 15));
    }
    await wait(async () => (await ctx.deps.db.userActivity.count({ where: { userId: a.userId, type: 'VIEW_ITEM' } })) === 3);

    const mine = await ctx.http().get('/me/recently-viewed').set(a.auth);
    expect(mine.status).toBe(200);
    expect(mine.body.items.map((x: { id: string }) => x.id)).toEqual([items[2]!.id, items[1]!.id, items[0]!.id]);
    expect(JSON.stringify(mine.body)).not.toContain(owner.phone.slice(3));
    // B never sees A's history.
    expect((await ctx.http().get('/me/recently-viewed').set(b.auth)).body.items).toEqual([]);
    // Signed-out and junk query are refused.
    expect((await ctx.http().get('/me/recently-viewed')).status).toBe(401);
    expect((await ctx.http().get('/me/recently-viewed?x=1').set(a.auth)).status).toBe(400);

    // An item that is no longer live drops out.
    await ctx.deps.db.listing.update({ where: { id: items[1]!.id }, data: { status: 'REMOVED' } });
    expect((await ctx.http().get('/me/recently-viewed').set(a.auth)).body.items).toHaveLength(2);
    // Blocking the owner hides their items.
    await ctx.http().post(`/blocks/${owner.userId}`).set(a.auth).send({});
    expect((await ctx.http().get('/me/recently-viewed').set(a.auth)).body.items).toHaveLength(0);
    await ctx.http().delete(`/blocks/${owner.userId}`).set(a.auth);

    expect((await ctx.http().delete('/me/recently-viewed').set(a.auth)).body).toEqual({ ok: true });
    expect((await ctx.http().get('/me/recently-viewed').set(a.auth)).body.items).toEqual([]);
    // Admin activity is untouched by Clear.
    expect(await ctx.deps.db.userActivity.count({ where: { userId: a.userId, type: 'VIEW_ITEM' } })).toBe(3);
  });

  it('guest cards: live items only, in the order asked, at most 20 ids', async () => {
    const owner = await login(ctx);
    const l1 = await makeListing(ctx.deps, owner.userId, { cityId: base.city.id, areaId: base.area.id, categoryId: base.cameras.id });
    const l2 = await makeListing(ctx.deps, owner.userId, { cityId: base.city.id, areaId: base.area.id, categoryId: base.tools.id, title: 'Ladder 8 feet aluminium' });
    const draft = await makeListing(ctx.deps, owner.userId, { cityId: base.city.id, areaId: base.area.id, categoryId: base.tools.id, status: 'DRAFT' });
    const r = await ctx.http().get(`/listings/cards?ids=${l2.id},${draft.id},${l1.id}`);
    expect(r.status).toBe(200);
    expect(r.body.items.map((x: { id: string }) => x.id)).toEqual([l2.id, l1.id]);
    const many = Array.from({ length: 21 }, () => randomUUID()).join(',');
    expect((await ctx.http().get(`/listings/cards?ids=${many}`)).status).toBe(400);
    expect((await ctx.http().get('/listings/cards?ids=not-a-uuid')).status).toBe(400);
    expect((await ctx.http().get('/listings/cards')).status).toBe(400);
    expect((await ctx.http().get(`/listings/cards?ids=${l1.id}&extra=1`)).status).toBe(400);
  });
});

describe('similar items', () => {
  it('same city and category; same area first, then closest rent; never the item itself, drafts or blocked owners', async () => {
    const owner = await login(ctx);
    const other = await login(ctx);
    const viewer = await login(ctx);
    const mk = (u: Session, f: { areaId?: string; categoryId?: string; rent: number; status?: 'LIVE' | 'DRAFT'; title: string }) =>
      makeListing(ctx.deps, u.userId, { cityId: base.city.id, areaId: f.areaId ?? base.area.id, categoryId: f.categoryId ?? base.cameras.id, minRentPaise: f.rent, status: f.status, title: f.title });
    const item = await mk(owner, { rent: 50_000, title: 'Canon 200D base item' });
    const farCheap = await mk(other, { areaId: base.area2.id, rent: 51_000, title: 'Nikon D5600 other area' });
    const nearDear = await mk(other, { rent: 90_000, title: 'Sony A6400 same area' });
    const nearClose = await mk(owner, { rent: 55_000, title: 'Canon 90D same area' });
    await mk(other, { categoryId: base.tools.id, rent: 50_000, title: 'Drill other category' });
    await mk(other, { rent: 50_000, status: 'DRAFT', title: 'Draft camera never shown' });

    const r = await ctx.http().get(`/listings/${item.id}/similar`);
    expect(r.status).toBe(200);
    expect(r.body.items.map((x: { id: string }) => x.id)).toEqual([nearClose.id, nearDear.id, farCheap.id]);

    await ctx.http().post(`/blocks/${other.userId}`).set(viewer.auth).send({});
    const v = await ctx.http().get(`/listings/${item.id}/similar`).set(viewer.auth);
    expect(v.body.items.map((x: { id: string }) => x.id)).toEqual([nearClose.id]);

    expect((await ctx.http().get(`/listings/${randomUUID()}/similar`)).status).toBe(404);
    expect((await ctx.http().get(`/listings/${item.id}/similar?x=1`)).status).toBe(400);
    expect((await ctx.http().get('/listings/nope/similar')).status).toBe(400);
  });
});

// ==================================================================== reply badge + quick replies

describe('owner reply time', () => {
  async function chatWith(ownerId: string, listingId: string, replyAfterMin: number | null) {
    const seeker = await makeUserDirect(ctx.deps, base.city.id);
    const chat = await ctx.deps.db.chat.create({ data: { listingId, seekerId: seeker.id, ownerId } });
    const asked = new Date(Date.now() - 3 * DAY_MS);
    await ctx.deps.db.chatMessage.create({ data: { chatId: chat.id, senderId: seeker.id, clientId: randomUUID(), bodyEnc: 'x', createdAt: asked } });
    if (replyAfterMin !== null) {
      await ctx.deps.db.chatMessage.create({ data: { chatId: chat.id, senderId: ownerId, clientId: randomUUID(), bodyEnc: 'y', createdAt: new Date(asked.getTime() + replyAfterMin * 60_000) } });
    }
  }

  it('fast owners get a badge; slow and new owners get none', async () => {
    const mkOwner = async () => ({ userId: (await makeUserDirect(ctx.deps, base.city.id)).id });
    const fast = await mkOwner();
    const slow = await mkOwner();
    const fresh = await mkOwner();
    const lf = await makeListing(ctx.deps, fast.userId, { cityId: base.city.id, areaId: base.area.id, categoryId: base.cameras.id });
    const ls = await makeListing(ctx.deps, slow.userId, { cityId: base.city.id, areaId: base.area.id, categoryId: base.cameras.id });
    const ln = await makeListing(ctx.deps, fresh.userId, { cityId: base.city.id, areaId: base.area.id, categoryId: base.cameras.id });
    for (const m of [4, 6, 8]) await chatWith(fast.userId, lf.id, m);
    for (const m of [null, null, 30 * 60]) await chatWith(slow.userId, ls.id, m); // 1 of 3 within a day
    for (const m of [5, 5]) await chatWith(fresh.userId, ln.id, m); // only 2 chats

    expect(await runReplyStats(ctx.deps)).toMatchObject({ updated: 3 });
    expect((await ctx.http().get(`/listings/${lf.id}`)).body.owner.reply).toEqual({ within: '10m', rate: 100 });
    expect((await ctx.http().get(`/listings/${ls.id}`)).body.owner.reply).toBeNull();
    expect((await ctx.http().get(`/listings/${ln.id}`)).body.owner.reply).toBeNull();

    // No new chats for 60 days: the badge goes.
    await ctx.deps.db.chat.updateMany({ where: { ownerId: fast.userId }, data: { createdAt: new Date(Date.now() - 70 * DAY_MS) } });
    await runReplyStats(ctx.deps);
    expect((await ctx.http().get(`/listings/${lf.id}`)).body.owner.reply).toBeNull();
  });
});

describe('quick replies', () => {
  it('come from settings; only a Super admin changes them; phone numbers refused; audited', async () => {
    const pub = await ctx.http().get('/settings/public');
    expect(Object.keys(pub.body.quickReplies).sort()).toEqual(['owner', 'ownerHi', 'seeker', 'seekerHi']);
    expect(pub.body.quickReplies.seeker[0]).toBe('Is this available?');

    const value = { seeker: ['Is it free this Sunday?'], seekerHi: ['क्या रविवार को खाली है?'], owner: ['Yes, come by 5 pm.'], ownerHi: ['हाँ, 5 बजे आ जाइए।'] };
    const admin = await adminLogin(ctx, 'ADMIN');
    expect((await ctx.http().put('/admin/settings/quickReplies').set(admin.headers).send(value)).status).toBe(403);
    const sup = await adminLogin(ctx, 'SUPER_ADMIN');
    expect((await ctx.http().put('/admin/settings/quickReplies').set(sup.headers).send({ ...value, owner: ['Call me on 9876543210'] })).status).toBe(400);
    expect((await ctx.http().put('/admin/settings/quickReplies').set(sup.headers).send({ ...value, extra: [] })).status).toBe(400);
    expect((await ctx.http().put('/admin/settings/quickReplies').set(sup.headers).send({ ...value, seeker: Array(7).fill('Is this free?') })).status).toBe(400);
    expect((await ctx.http().put('/admin/settings/quickReplies').set(sup.headers).send(value)).status).toBe(200);
    expect((await ctx.http().get('/settings/public')).body.quickReplies).toEqual(value);
    expect(await ctx.deps.db.auditLog.count({ where: { action: 'settings.quickReplies' } })).toBe(1);
    const app = await login(ctx);
    expect([401, 403]).toContain((await ctx.http().put('/admin/settings/quickReplies').set(app.auth).send(value)).status);
  });
});

// ==================================================================== search alerts

describe('search alerts', () => {
  const create = (s: Session, body: Record<string, unknown>) => ctx.http().post('/alerts').set(s.auth).send(body);

  it('save, list, delete; duplicates, limits and someone else’s alert', async () => {
    const a = await loginWithProfile(ctx, base.city.id, 'Arjun');
    const b = await loginWithProfile(ctx, base.city.id, 'Bina');
    const made = await create(a, { city: base.city.id, q: 'canon 9876543210 lens', max: 600, verified: true });
    expect(made.status).toBe(200);
    expect(made.body).toMatchObject({ q: 'canon # lens', maxPaise: 60_000, period: 'day', verified: true, matches: 0, city: { name: 'Lucknow' } });
    expect(JSON.stringify(made.body)).not.toContain('9876543210');

    expect((await create(a, { city: base.city.id, q: 'canon 9876543210 lens', max: 600, verified: true })).body.error.code).toBe('ALERT_EXISTS');
    expect((await create(a, { city: base.city.id })).body.error.code).toBe('ALERT_TOO_WIDE');
    expect((await create(a, { city: base.closed.id, q: 'drill' })).body.error.code).toBe('CITY_CLOSED');
    expect((await create(a, { city: base.city.id, q: 'drill', extra: 1 })).status).toBe(400);
    expect((await create(a, { city: base.city.id, category: randomUUID() })).body.error.code).toBe('BAD_CATEGORY');
    expect((await ctx.http().post('/alerts').send({ city: base.city.id, q: 'x y' })).status).toBe(401);

    for (let i = 0; i < 9; i++) expect((await create(a, { city: base.city.id, q: `item${i}` })).status).toBe(200);
    expect((await create(a, { city: base.city.id, q: 'eleventh' })).body.error.code).toBe('ALERT_LIMIT');

    const list = await ctx.http().get('/alerts/mine?limit=5').set(a.auth);
    expect(list.body).toMatchObject({ total: 10 });
    expect(list.body.items).toHaveLength(5);
    expect(list.body.nextCursor).not.toBeNull();
    expect((await ctx.http().get('/alerts/mine').set(b.auth)).body.total).toBe(0);
    expect((await ctx.http().get('/alerts/mine?x=1').set(a.auth)).status).toBe(400);

    expect((await ctx.http().delete(`/alerts/${made.body.id}`).set(b.auth)).status).toBe(404);
    expect((await ctx.http().delete(`/alerts/${made.body.id}`).set(a.auth)).body).toEqual({ ok: true });
    expect((await ctx.http().delete(`/alerts/${made.body.id}`).set(a.auth)).status).toBe(404);
    expect((await ctx.http().delete('/alerts/abc').set(a.auth)).status).toBe(400);
  });

  it('a new live item pushes matching alerts once; owner, blocked people, other words and unverified owners are skipped', async () => {
    await setReview(ctx.deps, false);
    const owner = await loginWithProfile(ctx, base.city.id, 'Rahul Owner');
    await giveActivePlan(ctx.deps, owner.userId);
    await ctx.deps.db.user.update({ where: { id: owner.userId }, data: { createdAt: addDays(new Date(), -5) } });
    const match = await loginWithProfile(ctx, base.city.id, 'Match Person');
    const verifiedOnly = await loginWithProfile(ctx, base.city.id, 'Verified Only');
    const wrongWords = await loginWithProfile(ctx, base.city.id, 'Wrong Words');
    const tooCheap = await loginWithProfile(ctx, base.city.id, 'Too Cheap');
    const blocker = await loginWithProfile(ctx, base.city.id, 'Blocker');
    await create(match, { city: base.city.id, q: 'canon', max: 600 });
    await create(verifiedOnly, { city: base.city.id, category: base.cameras.id, verified: true });
    await create(wrongWords, { city: base.city.id, q: 'nikon' });
    await create(tooCheap, { city: base.city.id, q: 'canon', max: 100 });
    await create(blocker, { city: base.city.id, q: 'canon' });
    await create(owner, { city: base.city.id, q: 'canon' });
    await ctx.http().post(`/blocks/${owner.userId}`).set(blocker.auth).send({});

    const created = await ctx.http().post('/listings').set(owner.auth).send({
      title: 'Canon 200D with 18-55 lens', description: 'Light DSLR, great for weddings. Bag and 32GB card included.',
      categoryId: base.cameras.id, areaId: base.area.id, rentDay: 450, deposit: 3000, condition: 'GOOD', imageIds: [await photo(owner.userId, 'listing')], submit: true,
    });
    expect(created.body.listing.status).toBe('LIVE');
    const pushes = await ctx.deps.db.notification.findMany({ where: { type: 'ALERT_MATCH' } });
    expect(pushes.map((p) => p.userId)).toEqual([match.userId]);
    expect(pushes[0]!.data).toMatchObject({ listingId: created.body.listing.id });
    expect((await ctx.http().get('/alerts/mine').set(match.auth)).body.items[0].matches).toBe(1);
    // A second run for the same item sends nothing.
    expect(await runAlertMatch(ctx.deps, created.body.listing.id)).toMatchObject({ sent: 0 });
  });

  it('admin approval is what makes it go out when review is on', async () => {
    await setReview(ctx.deps, true);
    const owner = await loginWithProfile(ctx, base.city.id, 'Rahul Owner');
    await giveActivePlan(ctx.deps, owner.userId);
    await ctx.deps.db.user.update({ where: { id: owner.userId }, data: { createdAt: addDays(new Date(), -5) } });
    const seeker = await loginWithProfile(ctx, base.city.id, 'Seeker');
    await create(seeker, { city: base.city.id, q: 'tripod' });
    const created = await ctx.http().post('/listings').set(owner.auth).send({
      title: 'Tripod stand 6 feet', description: 'Strong tripod, fits all cameras and phones. Bag included.',
      categoryId: base.cameras.id, areaId: base.area.id, rentDay: 100, deposit: 500, condition: 'GOOD', imageIds: [await photo(owner.userId, 'listing')], submit: true,
    });
    expect(created.body.listing.status).toBe('REVIEW');
    expect(await ctx.deps.db.notification.count({ where: { type: 'ALERT_MATCH' } })).toBe(0);
    const admin = await adminLogin(ctx);
    await ctx.http().post(`/admin/listings/${created.body.listing.id}/action`).set(admin.headers).send({ action: 'approve' });
    expect(await ctx.deps.db.notification.count({ where: { type: 'ALERT_MATCH', userId: seeker.userId } })).toBe(1);
  });

  it('at most one push per alert per 6 hours and 5 per person a day; expired alerts are ignored', async () => {
    const owner = await login(ctx);
    const s = await loginWithProfile(ctx, base.city.id, 'Seeker');
    await create(s, { city: base.city.id, q: 'speaker' });
    for (let i = 0; i < 6; i++) await create(s, { city: base.city.id, q: `drill${i}` });
    const late = await loginWithProfile(ctx, base.city.id, 'Late');
    const old = await create(late, { city: base.city.id, q: 'drill0' });
    await ctx.deps.db.searchAlert.update({ where: { id: old.body.id }, data: { expiresAt: new Date(Date.now() - 1000) } });

    const sp1 = await makeListing(ctx.deps, owner.userId, { cityId: base.city.id, areaId: base.area.id, categoryId: base.tools.id, title: 'Speaker big one' });
    const sp2 = await makeListing(ctx.deps, owner.userId, { cityId: base.city.id, areaId: base.area.id, categoryId: base.tools.id, title: 'Speaker small one' });
    expect((await runAlertMatch(ctx.deps, sp1.id)).sent).toBe(1);
    expect((await runAlertMatch(ctx.deps, sp2.id)).sent).toBe(0); // same alert within 6 hours
    for (let i = 0; i < 6; i++) {
      const l = await makeListing(ctx.deps, owner.userId, { cityId: base.city.id, areaId: base.area.id, categoryId: base.tools.id, title: `Bosch drill${i} machine` });
      await runAlertMatch(ctx.deps, l.id);
    }
    expect(await ctx.deps.db.notification.count({ where: { type: 'ALERT_MATCH', userId: s.userId } })).toBe(5);
    expect(await ctx.deps.db.notification.count({ where: { type: 'ALERT_MATCH', userId: late.userId } })).toBe(0);
  });
});

// ==================================================================== rentals: check, condition, problems, reminders

async function rentalSetup(opts: { deposit?: number } = {}) {
  const owner = await login(ctx);
  const seeker = await login(ctx);
  const stranger = await login(ctx);
  await ctx.deps.db.user.update({ where: { id: owner.userId }, data: { name: 'Rahul Srivastava' } });
  await ctx.deps.db.user.update({ where: { id: seeker.userId }, data: { name: 'Sneha Kapoor' } });
  const listing = await makeListing(ctx.deps, owner.userId, { cityId: base.city.id, areaId: base.area.id, categoryId: base.cameras.id });
  await ctx.deps.db.listing.update({ where: { id: listing.id }, data: { depositPaise: opts.deposit ?? 300_000 } });
  const chat = (await ctx.http().post('/chats').set(seeker.auth).send({ listingId: listing.id })).body;
  return { owner, seeker, stranger, listing, chatId: chat.id as string };
}
const AGREE = { agree: true, agreementVersion: AGREEMENT_VERSION };
const act = (s: Session, id: string, what: string, body: Record<string, unknown> = what === 'confirm' ? AGREE : {}) => ctx.http().post(`/rentals/${id}/${what}`).set(s.auth).send(body);
/** A handed-over rental. `late` moves the dates into the past afterwards (n days overdue). */
async function activeRental(opts: { deposit?: number; late?: number } = {}) {
  const x = await rentalSetup(opts);
  const id = (await ctx.http().post(`/chats/${x.chatId}/rentals`).set(x.owner.auth).send({ startDate: d(0), endDate: d(1), depositPaise: opts.deposit ?? 300_000 })).body.id as string;
  await act(x.seeker, id, 'confirm');
  const h = await act(x.owner, id, 'handover', { photoIds: [await photo(x.owner.userId), await photo(x.owner.userId)] });
  expect(h.body.status).toBe('ACTIVE');
  if (opts.late) {
    await ctx.deps.db.rental.update({ where: { id }, data: { startDate: new Date(`${d(-opts.late - 2)}T00:00:00Z`), endDate: new Date(`${d(-opts.late)}T00:00:00Z`) } });
  }
  return { ...x, id };
}

describe('seeker check after handover', () => {
  it('only the seeker, once, within 48 hours; a problem needs a photo and words and reaches the owner and the team', async () => {
    const { owner, seeker, stranger, id } = await activeRental();
    const before = await ctx.http().get(`/rentals/${id}`).set(seeker.auth);
    expect(before.body.can.check).toBe(true);
    expect(before.body.can.report).toEqual(['NOT_AS_SHOWN']);
    expect((await ctx.http().get(`/rentals/${id}`).set(owner.auth)).body.can.check).toBe(false);

    expect((await act(stranger, id, 'received', { ok: true })).status).toBe(404);
    expect((await act(owner, id, 'received', { ok: true })).body.error.code).toBe('SEEKER_ONLY');
    expect((await act(seeker, id, 'received', { ok: false, note: 'Lens is scratched badly' })).body.error.code).toBe('PHOTO_NEEDED');
    expect((await act(seeker, id, 'received', { ok: false, photoIds: [await photo(seeker.userId)] })).body.error.code).toBe('NOTE_NEEDED');
    expect((await act(seeker, id, 'received', { ok: false, note: 'x', photoIds: [await photo(owner.userId)] })).status).toBe(400); // not my photo
    expect((await act(seeker, id, 'received', { ok: 'yes' })).status).toBe(400);
    expect((await act(seeker, id, 'received', { ok: true, extra: 1 })).status).toBe(400);
    expect((await act(seeker, id, 'received', { ok: false, note: 'call 9876543210', photoIds: [await photo(seeker.userId)] })).body.error.code).toBe('PHONE_NOT_ALLOWED');

    const r = await act(seeker, id, 'received', { ok: false, note: 'Lens has a deep scratch', photoIds: [await photo(seeker.userId)] });
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({ seekerCheck: 'PROBLEM', seekerNote: 'Lens has a deep scratch', can: { check: false, report: [] } });
    expect(r.body.seekerPhotos[0]).toContain('sig=');
    expect(r.body.issues).toEqual([expect.objectContaining({ kind: 'NOT_AS_SHOWN', mine: true, status: 'OPEN', adminNote: null })]);
    expect(await ctx.deps.db.notification.count({ where: { userId: owner.userId, type: 'RENTAL_CHECK_PROBLEM' } })).toBe(1);
    expect((await act(seeker, id, 'received', { ok: true })).body.error.code).toBe('ALREADY_CHECKED');
    // The owner sees the seeker's photos too; a stranger sees nothing.
    expect((await ctx.http().get(`/rentals/${id}`).set(owner.auth)).body.seekerPhotos).toHaveLength(1);
    expect((await ctx.http().get(`/rentals/${id}`).set(stranger.auth)).status).toBe(404);
  });

  it('“all good” needs nothing; the check closes after 48 hours', async () => {
    const one = await activeRental();
    expect((await act(one.seeker, one.id, 'received', { ok: true })).body).toMatchObject({ seekerCheck: 'OK', issues: [] });
    const two = await activeRental();
    await ctx.deps.db.rental.update({ where: { id: two.id }, data: { handedAt: new Date(Date.now() - 49 * 3600 * 1000) } });
    expect((await act(two.seeker, two.id, 'received', { ok: true })).body.error.code).toBe('CHECK_CLOSED');
  });
});

describe('handover and return rules', () => {
  it('handover needs 2 photos; return needs a condition, the deposit answer, and proof for damage', async () => {
    const x = await rentalSetup();
    const id = (await ctx.http().post(`/chats/${x.chatId}/rentals`).set(x.owner.auth).send({ startDate: d(0), endDate: d(1), depositPaise: 300_000 })).body.id as string;
    await act(x.seeker, id, 'confirm');
    expect((await act(x.owner, id, 'handover', {})).status).toBe(400);
    expect((await act(x.owner, id, 'handover', { photoIds: [await photo(x.owner.userId)] })).status).toBe(400);
    const same = await photo(x.owner.userId);
    expect((await act(x.owner, id, 'handover', { photoIds: [same, same] })).body.error.code).toBe('DUPLICATE_UPLOAD');
    expect((await act(x.owner, id, 'handover', { photoIds: [await photo(x.owner.userId), await photo(x.owner.userId)] })).body.status).toBe('ACTIVE');

    expect((await act(x.owner, id, 'return', {})).status).toBe(400);
    expect((await act(x.owner, id, 'return', { condition: 'BROKEN' })).status).toBe(400);
    expect((await act(x.owner, id, 'return', { condition: 'OK' })).body.error.code).toBe('DEPOSIT_ANSWER_NEEDED');
    expect((await act(x.owner, id, 'return', { condition: 'DAMAGE', depositReturned: false, note: 'Lens cracked' })).body.error.code).toBe('PHOTO_NEEDED');
    expect((await act(x.owner, id, 'return', { condition: 'MISSING', depositReturned: false, photoIds: [await photo(x.owner.userId)] })).body.error.code).toBe('NOTE_NEEDED');
    expect((await act(x.seeker, id, 'return', { condition: 'OK', depositReturned: true })).body.error.code).toBe('OWNER_ONLY');

    const r = await act(x.owner, id, 'return', { condition: 'DAMAGE', depositReturned: false, note: 'Lens hood cracked', photoIds: [await photo(x.owner.userId)] });
    expect(r.body).toMatchObject({ status: 'RETURNED', returnCondition: 'DAMAGE', depositReturned: false });
    expect(r.body.issues).toEqual([expect.objectContaining({ kind: 'DAMAGE', mine: true, status: 'OPEN' })]);
    expect(await ctx.deps.db.notification.count({ where: { userId: x.seeker.userId, type: 'RENTAL_ISSUE_RAISED' } })).toBe(1);
    // The seeker can now say the deposit did not come back.
    expect((await ctx.http().get(`/rentals/${id}`).set(x.seeker.auth)).body.can.report).toEqual(['NOT_AS_SHOWN', 'DEPOSIT_NOT_RETURNED']);
  });

  it('no deposit: the deposit answer is not needed and stays empty', async () => {
    const { owner, id } = await activeRental({ deposit: 0 });
    const r = await act(owner, id, 'return', { condition: 'OK' });
    expect(r.body).toMatchObject({ status: 'RETURNED', returnCondition: 'OK', depositReturned: null });
  });
});

describe('report a problem', () => {
  it('only allowed kinds, once each, by the two people in the rental', async () => {
    const { owner, seeker, stranger, id } = await activeRental({ late: 1 });
    const send = (s: Session, body: Record<string, unknown>) => act(s, id, 'issue', body);
    expect((await ctx.http().get(`/rentals/${id}`).set(owner.auth)).body.can.report).toEqual(['NOT_RETURNED']);
    expect((await send(stranger, { kind: 'NOT_RETURNED', note: 'Not returned after many calls' })).status).toBe(404);
    expect((await send(owner, { kind: 'DAMAGE', note: 'It came back broken badly' })).body.error.code).toBe('ISSUE_NOT_ALLOWED');
    expect((await send(owner, { kind: 'NOT_RETURNED', note: 'short' })).status).toBe(400);
    expect((await send(owner, { kind: 'STOLEN', note: 'Not returned after many calls' })).status).toBe(400);
    expect((await send(owner, { kind: 'NOT_RETURNED', note: 'Not returned after many calls', x: 1 })).status).toBe(400);
    const ok = await send(owner, { kind: 'NOT_RETURNED', note: 'Not returned after many calls' });
    expect(ok.status).toBe(200);
    expect(ok.body.can.report).toEqual([]);
    expect((await send(owner, { kind: 'NOT_RETURNED', note: 'Not returned after many calls' })).body.error.code).toBe('ISSUE_EXISTS');
    expect(await ctx.deps.db.notification.count({ where: { userId: seeker.userId, type: 'RENTAL_ISSUE_RAISED' } })).toBe(1);

    // After the return: the owner can report damage (with a photo), the seeker the deposit.
    await act(owner, id, 'return', { condition: 'OK', depositReturned: false });
    expect((await send(owner, { kind: 'DAMAGE', note: 'Found a dent later on the body' })).body.error.code).toBe('PHOTO_NEEDED');
    expect((await send(owner, { kind: 'DAMAGE', note: 'Found a dent later on the body', photoIds: [await photo(owner.userId)] })).status).toBe(200);
    expect((await send(seeker, { kind: 'DEPOSIT_NOT_RETURNED', note: 'Owner kept the 3000 deposit' })).status).toBe(200);
    expect((await send(seeker, { kind: 'NOT_RETURNED', note: 'This is not mine to report' })).body.error.code).toBe('ISSUE_NOT_ALLOWED');
    // 30 days after the return nothing more can be reported.
    await ctx.deps.db.rental.update({ where: { id }, data: { returnedAt: new Date(Date.now() - 31 * DAY_MS), handedAt: new Date(Date.now() - 34 * DAY_MS) } });
    expect((await send(seeker, { kind: 'NOT_AS_SHOWN', note: 'It was not like the photos' })).body.error.code).toBe('ISSUE_NOT_ALLOWED');
  });

  it('5 reports a day per person', async () => {
    const { owner, id } = await activeRental({ late: 1 });
    for (let i = 0; i < 5; i++) await act(owner, id, 'issue', { kind: 'NOT_RETURNED', note: 'Not returned after many calls' });
    expect((await act(owner, id, 'issue', { kind: 'NOT_RETURNED', note: 'Not returned after many calls' })).status).toBe(429);
  });
});

describe('admin: rental problems', () => {
  it('admins list and open problems with both sides’ photos (audited), then resolve once; app users cannot', async () => {
    const { owner, seeker, id } = await activeRental();
    await act(seeker, id, 'received', { ok: false, note: 'Battery does not charge', photoIds: [await photo(seeker.userId)] });
    await act(owner, id, 'return', { condition: 'DAMAGE', depositReturned: false, note: 'Strap torn', photoIds: [await photo(owner.userId)] });
    const admin = await adminLogin(ctx);

    expect([401, 403]).toContain((await ctx.http().get('/admin/rental-issues').set(owner.auth)).status);
    expect((await ctx.http().get('/admin/rental-issues?pageSize=51').set(admin.headers)).status).toBe(400);
    expect((await ctx.http().get('/admin/rental-issues?status=MAYBE').set(admin.headers)).status).toBe(400);
    const list = await ctx.http().get('/admin/rental-issues').set(admin.headers);
    expect(list.body).toMatchObject({ total: 2, open: 2 });
    expect(list.body.items[0]).toMatchObject({ kind: 'NOT_AS_SHOWN', raisedBy: { role: 'SEEKER', name: 'Sneha' }, photoCount: 1, rental: { listing: { title: 'Canon 1500D with kit lens' } } });
    expect(JSON.stringify(list.body)).not.toMatch(/\+91|98\d{8}/);

    const issueId = list.body.items[1].id as string;
    const one = await ctx.http().get(`/admin/rental-issues/${issueId}`).set(admin.headers);
    expect(one.status).toBe(200);
    expect(one.body).toMatchObject({ kind: 'DAMAGE', note: 'Strap torn', raisedBy: { role: 'OWNER' }, rental: { depositPaise: 300_000, returnCondition: 'DAMAGE', depositReturned: false } });
    expect(one.body.rental.handover.photos).toHaveLength(2);
    expect(one.body.rental.seekerCheck.photos[0]).toContain('sig=');
    expect(one.body.rental.return.photos).toHaveLength(1);
    expect(one.body.all).toHaveLength(2);
    // Agreement and money, as the two reported it. No full UPI reference.
    expect(one.body.rental.agreement).toMatchObject({ version: 'RA-2026-12' });
    expect(one.body.rental.bookingRef).toMatch(/^QK-[0-9A-F]{8}$/);
    expect(one.body.rental.payments).toEqual([]);
    await ctx.deps.db.rentalPayment.create({ data: { rentalId: id, kind: 'RENT', method: 'UPI', status: 'CLAIMED', amountPaise: 10_000, utr: '123456789012', claimedAt: new Date() } });
    const withPay = await ctx.http().get(`/admin/rental-issues/${issueId}`).set(admin.headers);
    expect(withPay.body.rental.payments[0]).toMatchObject({ kind: 'RENT', status: 'CLAIMED', method: 'UPI', utrLast4: '9012' });
    expect(JSON.stringify(withPay.body)).not.toContain('123456789012');
    // The lister's page shows the trust level and a masked UPI ID only.
    await ctx.deps.db.user.update({ where: { id: one.body.rental.owner.id }, data: { payoutUpi: 'rahulsharma@okaxis', payoutName: 'Rahul' } });
    const u = await ctx.http().get(`/admin/users/${one.body.rental.owner.id}`).set(admin.headers);
    expect(u.body.trust.level).toMatch(/^(NEW|RISING|TRUSTED)$/);
    expect(u.body.trust.checks).toHaveLength(5);
    expect(u.body.payout.upiMasked).toBe('ra****@okaxis');
    expect(JSON.stringify(u.body)).not.toContain('rahulsharma');
    expect(JSON.stringify(one.body)).not.toContain(owner.phone.slice(3));
    expect(await ctx.deps.db.auditLog.count({ where: { action: 'rental_issue.view', entityId: issueId } })).toBe(2);
    expect((await ctx.http().get(`/admin/rental-issues/${randomUUID()}`).set(admin.headers)).status).toBe(404);

    expect((await ctx.http().post(`/admin/rental-issues/${issueId}/resolve`).set(admin.headers).send({ note: 'ok' })).status).toBe(400);
    expect((await ctx.http().post(`/admin/rental-issues/${issueId}/resolve`).set(admin.headers).send({ note: 'Spoke to both', x: 1 })).status).toBe(400);
    expect([401, 403]).toContain((await ctx.http().post(`/admin/rental-issues/${issueId}/resolve`).set(owner.auth).send({ note: 'Spoke to both' })).status);
    const done = await ctx.http().post(`/admin/rental-issues/${issueId}/resolve`).set(admin.headers).send({ note: 'Spoke to both. Renter pays ₹400 for the strap.' });
    expect(done.body).toMatchObject({ status: 'RESOLVED', adminNote: 'Spoke to both. Renter pays ₹400 for the strap.' });
    expect((await ctx.http().post(`/admin/rental-issues/${issueId}/resolve`).set(admin.headers).send({ note: 'Again and again' })).body.error.code).toBe('BAD_STATE');
    expect(await ctx.deps.db.auditLog.count({ where: { action: 'rental_issue.resolve', entityId: issueId } })).toBe(1);
    expect(await ctx.deps.db.notification.count({ where: { type: 'RENTAL_ISSUE_RESOLVED' } })).toBe(2);
    // Both people see the decision on the rental.
    const seen = await ctx.http().get(`/rentals/${id}`).set(seeker.auth);
    expect(seen.body.issues.find((i: { id: string }) => i.id === issueId)).toMatchObject({ status: 'RESOLVED', mine: false, adminNote: 'Spoke to both. Renter pays ₹400 for the strap.' });
    expect((await ctx.http().get('/admin/rental-issues?status=RESOLVED').set(admin.headers)).body.total).toBe(1);
    // The dashboard counts what is still open, for the sidebar badge.
    expect((await ctx.http().get('/admin/dashboard').set(admin.headers)).body.openRentalIssues).toBe(1);
  });
});

describe('return reminders', () => {
  const count = (type: string) => ctx.deps.db.notification.count({ where: { type } });

  it('evening before (from 6 pm), late on day 1, 3 and 7, each once, and nothing at night', async () => {
    const { id } = await activeRental();
    await runRentalReminders(ctx.deps, istAt(12));
    expect(await count('REMIND_RETURN_EVE')).toBe(0);
    await runRentalReminders(ctx.deps, istAt(23));
    expect(await count('REMIND_RETURN_EVE')).toBe(0); // quiet hours
    await runRentalReminders(ctx.deps, istAt(19));
    await runRentalReminders(ctx.deps, istAt(20));
    expect(await count('REMIND_RETURN_EVE')).toBe(2); // owner + seeker, once

    const setEnd = (n: number) => ctx.deps.db.rental.update({ where: { id }, data: { startDate: new Date(`${d(n - 2)}T00:00:00Z`), endDate: new Date(`${d(n)}T00:00:00Z`) } });
    await setEnd(-1);
    await runRentalReminders(ctx.deps, istAt(12));
    await runRentalReminders(ctx.deps, istAt(13));
    expect(await count('REMIND_LATE')).toBe(2);
    await setEnd(-2);
    await runRentalReminders(ctx.deps, istAt(12));
    expect(await count('REMIND_LATE')).toBe(2); // nothing on day 2
    await setEnd(-3);
    await runRentalReminders(ctx.deps, istAt(12));
    await runRentalReminders(ctx.deps, istAt(14));
    expect(await count('REMIND_LATE')).toBe(4);
    await setEnd(-8);
    await runRentalReminders(ctx.deps, istAt(5)); // night: nothing
    expect(await count('REMIND_LATE')).toBe(4);
    await runRentalReminders(ctx.deps, istAt(10));
    expect(await count('REMIND_LATE')).toBe(6);
    expect((await ctx.deps.db.rental.findUniqueOrThrow({ where: { id } })).lateReminders).toEqual([1, 3, 7]);
    const n = await ctx.deps.db.notification.findFirstOrThrow({ where: { type: 'REMIND_LATE' }, orderBy: { createdAt: 'desc' } });
    expect(n.title).toContain('8 day');
  });
});

describe('photo clean-up', () => {
  it('photos go 90 days after the rental closes, but not while a problem is open', async () => {
    const { owner, seeker, id } = await activeRental();
    await act(owner, id, 'return', { condition: 'DAMAGE', depositReturned: false, note: 'Strap torn', photoIds: [await photo(owner.userId)] });
    const r0 = await ctx.deps.db.rental.findUniqueOrThrow({ where: { id } });
    for (const k of [...r0.handoverPhotos, ...r0.returnPhotos]) await ctx.deps.storage.put('private', k, Buffer.from('x'), 'image/webp');
    await ctx.deps.db.rental.update({ where: { id }, data: { closedAt: new Date(Date.now() - 91 * DAY_MS) } });

    expect(await runRentalPhotoPurge(ctx.deps)).toEqual({ purged: 0 });
    await ctx.deps.db.rentalIssue.updateMany({ where: { rentalId: id }, data: { status: 'RESOLVED' } });
    expect(await runRentalPhotoPurge(ctx.deps)).toEqual({ purged: 1 });
    const r = await ctx.deps.db.rental.findUniqueOrThrow({ where: { id }, include: { issues: true } });
    expect(r).toMatchObject({ handoverPhotos: [], returnPhotos: [], seekerPhotos: [] });
    expect(r.issues[0]!.photos).toEqual([]);
    for (const k of r0.handoverPhotos) expect(await ctx.deps.storage.get('private', k)).toBeNull();
    expect((await ctx.http().get(`/rentals/${id}`).set(seeker.auth)).body.photosRemoved).toBe(true);
    expect(await runRentalPhotoPurge(ctx.deps)).toEqual({ purged: 0 });
  });
});

// ==================================================================== deposit

describe('security deposit on items', () => {
  it('is required when adding an item; the app gets a suggestion from the server', async () => {
    const s = await loginWithProfile(ctx, base.city.id);
    await giveActivePlan(ctx.deps, s.userId);
    const item = { title: 'Canon 200D with 18-55 lens', description: 'Light DSLR, great for weddings. Bag included.', categoryId: base.cameras.id, areaId: base.area.id, rentDay: 300, condition: 'GOOD', submit: false };
    expect((await ctx.http().post('/listings').set(s.auth).send(item)).status).toBe(400);
    expect((await ctx.http().post('/listings').set(s.auth).send({ ...item, deposit: 0 })).status).toBe(400);
    expect((await ctx.http().post('/listings').set(s.auth).send({ ...item, deposit: null })).status).toBe(400);
    expect((await ctx.http().post('/listings').set(s.auth).send({ ...item, deposit: 1500 })).status).toBe(200);

    const sug = (q: string, auth = s.auth) => ctx.http().get(`/listings/deposit-suggestion${q}`).set(auth);
    expect((await sug('?rentDay=300')).body).toEqual({ depositPaise: 150_000 });
    expect((await sug('?rentDay=50')).body).toEqual({ depositPaise: 50_000 });
    expect((await sug('?rentWeek=2100')).body).toEqual({ depositPaise: 150_000 });
    expect((await sug('?rentDay=300&x=1')).status).toBe(400);
    expect((await sug('?rentDay=-5')).status).toBe(400);
    expect((await ctx.http().get('/listings/deposit-suggestion?rentDay=300')).status).toBe(401);

    // Old drafts without a deposit must add one before going live.
    const old = await makeListing(ctx.deps, s.userId, { cityId: base.city.id, areaId: base.area.id, categoryId: base.cameras.id, status: 'DRAFT' });
    expect((await ctx.http().post(`/listings/${old.id}/status`).set(s.auth).send({ action: 'submit' })).body.error.code).toBe('DEPOSIT_NEEDED');
    expect((await ctx.http().patch(`/listings/${old.id}`).set(s.auth).send({ deposit: null })).status).toBe(400);
  });
});

describe('terms and privacy', () => {
  it('terms explain deposit, condition photos and paying for damage; privacy says how long photos and alerts are kept', async () => {
    const terms = (await ctx.http().get('/terms')).text;
    expect(terms).toContain('Version 2026-12');
    for (const t of ['Security deposit.', 'Photos are the record of condition.', 'Loss or damage.', 'legal action', 'Quickett does not hold it']) expect(terms).toContain(t);
    const privacy = (await ctx.http().get('/privacy')).text;
    expect(privacy).toContain('90 days after the rental ends');
    expect(privacy).toContain('Search alerts you save');
  });
});
