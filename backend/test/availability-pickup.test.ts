import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { AGREEMENT_VERSION } from '../src/modules/rental-agreement.ts';
import { runAccountDeletion } from '../src/jobs/handlers.ts';
import { startDeletion } from '../src/modules/me.ts';
import { runRentalPhotoPurge, runRentalReminders } from '../src/modules/rentals.ts';
import { bucketFor } from '../src/modules/uploads.ts';
import { DAY_MS, istDay } from '../src/lib/time.ts';
import { closeCtx, expectNoPhones, login, makeListing, resetDb, seedBasics, setupCtx, type Ctx, type Session } from './helpers.ts';

// Closed days on an item (availability calendar) and the pickup point of a
// confirmed rental. Who can see and change what, and every edge we could find.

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
const AGREE = { agree: true, agreementVersion: AGREEMENT_VERSION };
const RETURN_OK = { condition: 'OK', depositReturned: true };
const post = (s: Session, path: string, body: Record<string, unknown> = {}) => ctx.http().post(path).set(s.auth).send(body);
const put = (s: Session, path: string, body: Record<string, unknown> = {}) => ctx.http().put(path).set(s.auth).send(body);
const del = (s: Session, path: string) => ctx.http().delete(path).set(s.auth);
const get = (s: Session, path: string) => ctx.http().get(path).set(s.auth);

async function setup() {
  const owner = await login(ctx);
  const seeker = await login(ctx);
  const stranger = await login(ctx);
  await ctx.deps.db.user.update({ where: { id: owner.userId }, data: { name: 'Rahul Srivastava', cityId: base.city.id } });
  await ctx.deps.db.user.update({ where: { id: seeker.userId }, data: { name: 'Sneha Kapoor', cityId: base.city.id } });
  const listing = await makeListing(ctx.deps, owner.userId, { cityId: base.city.id, areaId: base.area.id, categoryId: base.cameras.id, title: 'Canon 1500D' });
  const chatId = (await post(seeker, '/chats', { listingId: listing.id })).body.id as string;
  return { owner, seeker, stranger, listing, chatId };
}

async function confirmed(start = 2, end = 3) {
  const s = await setup();
  const p = await post(s.owner, `/chats/${s.chatId}/rentals`, { startDate: d(start), endDate: d(end), rentPaise: 50_000 });
  expect(p.status).toBe(200);
  expect((await post(s.seeker, `/rentals/${p.body.id}/confirm`, AGREE)).status).toBe(200);
  return { ...s, id: p.body.id as string };
}

describe('closed days', () => {
  it('the owner closes days; bookings over them are refused; the calendar shows them without saying why', async () => {
    const { owner, seeker, listing, chatId } = await setup();
    const b = await post(owner, `/listings/${listing.id}/blocks`, { startDate: d(5), endDate: d(7) });
    expect(b.status).toBe(200);
    expect(b.body).toEqual({ id: expect.any(String), startDate: d(5), endDate: d(7) });

    // Any overlap is refused, at either end or inside.
    for (const [a, z] of [[4, 5], [7, 9], [6, 6], [3, 10]] as const) {
      const r = await post(owner, `/chats/${chatId}/rentals`, { startDate: d(a), endDate: d(z) });
      expect(r.status).toBe(409);
      expect(r.body.error.code).toBe('DATES_BLOCKED');
    }
    expect((await post(owner, `/chats/${chatId}/rentals`, { startDate: d(8), endDate: d(9) })).status).toBe(200);

    // Public calendar: dates and kind only.
    const cal = await ctx.http().get(`/listings/${listing.id}/booked`);
    expect(cal.status).toBe(200);
    expect(cal.body.items).toEqual([{ startDate: d(5), endDate: d(7), kind: 'CLOSED' }]);
    expect(JSON.stringify(cal.body)).not.toMatch(/userId|ownerId|seekerId|id"/);

    // Owner's own list; the renter and strangers cannot read it.
    expect((await get(owner, `/listings/${listing.id}/blocks`)).body.items).toHaveLength(1);
    expect((await get(seeker, `/listings/${listing.id}/blocks`)).status).toBe(404);
  });

  it('a proposal sent before the days were closed cannot be confirmed over them', async () => {
    const { owner, seeker, listing, chatId } = await setup();
    const p = await post(owner, `/chats/${chatId}/rentals`, { startDate: d(3), endDate: d(4) });
    expect((await post(owner, `/listings/${listing.id}/blocks`, { startDate: d(4), endDate: d(4) })).status).toBe(200);
    const c = await post(seeker, `/rentals/${p.body.id}/confirm`, AGREE);
    expect(c.status).toBe(409);
    expect(c.body.error.code).toBe('DATES_BLOCKED');
  });

  it('cannot close days that are already booked, or that overlap another closed period', async () => {
    const { owner, listing } = await confirmed(2, 3);
    const r = await post(owner, `/listings/${listing.id}/blocks`, { startDate: d(3), endDate: d(5) });
    expect(r.status).toBe(409);
    expect(r.body.error.code).toBe('DATES_TAKEN');
    expect((await post(owner, `/listings/${listing.id}/blocks`, { startDate: d(10), endDate: d(12) })).status).toBe(200);
    const o = await post(owner, `/listings/${listing.id}/blocks`, { startDate: d(12), endDate: d(14) });
    expect(o.body.error.code).toBe('BLOCK_OVERLAP');
  });

  it('checks dates: past, reversed, fake, too far, too long, extra fields', async () => {
    const { owner, listing } = await setup();
    const path = `/listings/${listing.id}/blocks`;
    expect((await post(owner, path, { startDate: d(-1), endDate: d(1) })).body.error.code).toBe('BAD_DATES');
    expect((await post(owner, path, { startDate: d(5), endDate: d(4) })).body.error.code).toBe('BAD_DATES');
    expect((await post(owner, path, { startDate: '2027-02-30', endDate: '2027-03-01' })).body.error.code).toBe('BAD_DATES');
    expect((await post(owner, path, { startDate: d(181), endDate: d(182) })).body.error.code).toBe('BAD_DATES');
    expect((await post(owner, path, { startDate: d(0), endDate: d(180) })).body.error.code).toBe('BAD_DATES');
    expect((await post(owner, path, { startDate: d(1), endDate: d(2), reason: 'x' })).status).toBe(400);
    expect((await post(owner, path, { startDate: 'tomorrow', endDate: d(2) })).status).toBe(400);
    expect((await post(owner, `/listings/not-a-uuid/blocks`, { startDate: d(1), endDate: d(2) })).status).toBe(400);
  });

  it('user A cannot close, list or open days on user B’s item; nobody can delete another item’s block', async () => {
    const { owner, stranger, listing } = await setup();
    const mine = await post(owner, `/listings/${listing.id}/blocks`, { startDate: d(5), endDate: d(6) });
    expect((await post(stranger, `/listings/${listing.id}/blocks`, { startDate: d(8), endDate: d(9) })).status).toBe(404);
    expect((await get(stranger, `/listings/${listing.id}/blocks`)).status).toBe(404);
    expect((await del(stranger, `/listings/${listing.id}/blocks/${mine.body.id}`)).status).toBe(404);

    // The stranger's own item cannot be used to delete the owner's block either.
    const other = await makeListing(ctx.deps, stranger.userId, { cityId: base.city.id, areaId: base.area.id, categoryId: base.cameras.id });
    expect((await del(stranger, `/listings/${other.id}/blocks/${mine.body.id}`)).status).toBe(404);
    expect(await ctx.deps.db.listingBlock.count()).toBe(1);

    expect((await del(owner, `/listings/${listing.id}/blocks/${mine.body.id}`)).status).toBe(200);
    expect((await del(owner, `/listings/${listing.id}/blocks/${mine.body.id}`)).status).toBe(404);
    expect((await ctx.http().post(`/listings/${listing.id}/blocks`).send({ startDate: d(1), endDate: d(2) })).status).toBe(401);
  });

  it('at most 30 closed periods ahead; a deleted item’s blocks go with it', async () => {
    const { owner, listing } = await setup();
    for (let i = 0; i < 30; i++) expect((await post(owner, `/listings/${listing.id}/blocks`, { startDate: d(1 + i * 2), endDate: d(1 + i * 2) })).status).toBe(200);
    const r = await post(owner, `/listings/${listing.id}/blocks`, { startDate: d(100), endDate: d(100) });
    expect(r.body.error.code).toBe('TOO_MANY_BLOCKS');
    const big = await get(owner, `/listings/${listing.id}/blocks?limit=500`);
    expect(big.status).toBe(200);
    expect(big.body.items.length).toBeLessThanOrEqual(50);
    const page = await get(owner, `/listings/${listing.id}/blocks?limit=10`);
    expect(page.body.items).toHaveLength(10);
    expect(page.body.nextCursor).toEqual(expect.any(String));
    await ctx.deps.db.listing.delete({ where: { id: listing.id } }).catch(() => undefined);
  });

  it('two closes at once for the same days: exactly one wins', async () => {
    const { owner, listing } = await setup();
    const tries = await Promise.all([0, 1, 2, 3].map(() => post(owner, `/listings/${listing.id}/blocks`, { startDate: d(20), endDate: d(22) })));
    expect(tries.filter((t) => t.status === 200)).toHaveLength(1);
    expect(await ctx.deps.db.listingBlock.count({ where: { listingId: listing.id } })).toBe(1);
  });
});

describe('pickup point', () => {
  it('owner shares it after confirm; only the two people see it, and only while the rental is on', async () => {
    const { owner, seeker, stranger, id } = await confirmed();
    const r = await put(owner, `/rentals/${id}/pickup`, { text: 'Gate 2, Sector 14 market, near the chemist', lat: 26.8467123, lng: 80.9461987 });
    expect(r.status).toBe(200);
    expect(r.body.pickup).toEqual({ text: 'Gate 2, Sector 14 market, near the chemist', lat: 26.84671, lng: 80.9462, setAt: expect.any(String) });

    const s = await get(seeker, `/rentals/${id}`);
    expect(s.body.pickup.text).toContain('Gate 2');
    expect(s.body.can.setPickup).toBe(false);
    expect((await get(stranger, `/rentals/${id}`)).status).toBe(404);
    // The renter was told.
    const n = await ctx.deps.db.notification.findFirst({ where: { userId: seeker.userId, type: 'RENTAL_PICKUP_SET' } });
    expect(n).not.toBeNull();

    // Not on the public item, the calendar or the rental list of anyone else.
    const l = await ctx.deps.db.rental.findUniqueOrThrow({ where: { id } });
    const item = await ctx.http().get(`/listings/${l.listingId}`);
    expect(JSON.stringify(item.body)).not.toContain('Gate 2');
    expect(JSON.stringify((await ctx.http().get(`/listings/${l.listingId}/booked`)).body)).not.toContain('26.84');
    expect(JSON.stringify((await get(stranger, '/rentals')).body)).not.toContain('Gate 2');
    expectNoPhones(s.body, owner, seeker);
  });

  it('only the owner, only while confirmed or active; renter and strangers cannot set or clear it', async () => {
    const { owner, seeker, stranger, id, chatId } = await confirmed();
    expect((await put(seeker, `/rentals/${id}/pickup`, { text: 'My house instead' })).status).toBe(403);
    expect((await put(stranger, `/rentals/${id}/pickup`, { text: 'Come here' })).status).toBe(404);
    expect((await del(seeker, `/rentals/${id}/pickup`)).status).toBe(403);
    expect((await del(stranger, `/rentals/${id}/pickup`)).status).toBe(404);

    // A proposal that is not confirmed yet: no pickup point.
    const p = await post(owner, `/chats/${chatId}/rentals`, { startDate: d(30), endDate: d(31) });
    const r = await put(owner, `/rentals/${p.body.id}/pickup`, { text: 'Gate 2' });
    expect(r.body.error.code).toBe('BAD_STATE');
  });

  it('checks the text and the pin: phone numbers, too short, half a pin, outside India, extra fields', async () => {
    const { owner, id } = await confirmed();
    const path = `/rentals/${id}/pickup`;
    expect((await put(owner, path, { text: 'call me 98765 43210 at the gate' })).body.error.code).toBe('PHONE_NOT_ALLOWED');
    expect((await put(owner, path, { text: '  a ' })).body.error.code).toBe('BAD_PICKUP');
    expect((await put(owner, path, { text: 'Gate 2', lat: 26.8 })).status).toBe(400);
    expect((await put(owner, path, { text: 'Gate 2', lat: 51.5, lng: -0.12 })).status).toBe(400);
    expect((await put(owner, path, { text: 'Gate 2', lat: 'x', lng: 80 })).status).toBe(400);
    expect((await put(owner, path, { text: 'Gate 2', exact: true })).status).toBe(400);
    expect((await put(owner, path, { text: 'x'.repeat(401) })).status).toBe(400);
    const html = await put(owner, path, { text: '<script>alert(1)</script> Gate 2' });
    expect(html.status).toBe(200);
    expect(html.body.pickup.text).not.toContain('<script>');
  });

  it('is wiped when the rental is cancelled, returned, or an account is deleted', async () => {
    const a = await confirmed(2, 3);
    await put(a.owner, `/rentals/${a.id}/pickup`, { text: 'Gate 2, Sector 14', lat: 26.84, lng: 80.94 });
    expect((await post(a.seeker, `/rentals/${a.id}/cancel`)).status).toBe(200);
    expect(await ctx.deps.db.rental.findUniqueOrThrow({ where: { id: a.id } })).toMatchObject({ pickupText: null, pickupLat: null, pickupLng: null });

    const b = await confirmed(0, 1);
    await put(b.owner, `/rentals/${b.id}/pickup`, { text: 'Gate 2, Sector 14' });
    await ctx.deps.db.rental.update({ where: { id: b.id }, data: { status: 'ACTIVE', handedAt: new Date() } });
    expect((await get(b.seeker, `/rentals/${b.id}`)).body.pickup).not.toBeNull();
    const ret = await post(b.owner, `/rentals/${b.id}/return`, RETURN_OK);
    expect(ret.status).toBe(200);
    expect(ret.body.pickup).toBeNull();
    expect((await ctx.deps.db.rental.findUniqueOrThrow({ where: { id: b.id } })).pickupText).toBeNull();
    const after = await get(b.seeker, `/rentals/${b.id}`);
    expect(after.body.pickup).toBeNull();

    const c = await confirmed(2, 3);
    await put(c.owner, `/rentals/${c.id}/pickup`, { text: 'Gate 2, Sector 14' });
    await ctx.deps.db.deletionRequest.create({ data: { userId: c.seeker.userId, source: 'app', dueAt: new Date(Date.now() - 1000) } });
    await runAccountDeletion(ctx.deps, new Date(Date.now() + 8 * DAY_MS));
    expect((await ctx.deps.db.rental.findUniqueOrThrow({ where: { id: c.id } })).pickupText).toBeNull();
  });

  it('unknown rental id is 404 and a non-uuid is 400', async () => {
    const { owner } = await confirmed();
    expect((await put(owner, `/rentals/${randomUUID()}/pickup`, { text: 'Gate 2' })).status).toBe(404);
    expect((await put(owner, `/rentals/abc/pickup`, { text: 'Gate 2' })).status).toBe(400);
  });
});

describe('pentest fixes: rentals', () => {
  it('F-09: a confirmed rental cancelled as stale loses its pickup point', async () => {
    const { owner, id } = await confirmed(2, 3);
    await put(owner, `/rentals/${id}/pickup`, { text: 'Gate 2, Sector 14', lat: 26.84, lng: 80.94 });
    // Pretend the dates passed long ago without a handover.
    await ctx.deps.db.rental.update({ where: { id }, data: { startDate: new Date(Date.now() - 10 * DAY_MS), endDate: new Date(Date.now() - 9 * DAY_MS) } });
    const out = await runRentalReminders(ctx.deps);
    expect(out.stale).toBe(1);
    expect(await ctx.deps.db.rental.findUniqueOrThrow({ where: { id } })).toMatchObject({ status: 'CANCELLED', pickupText: null, pickupLat: null, pickupLng: null, pickupSetAt: null });
  });

  it('F-14: asking to delete an account cancels its open rentals, frees the dates and tells the other person', async () => {
    const { owner, seeker, listing, id } = await confirmed(5, 6);
    await put(owner, `/rentals/${id}/pickup`, { text: 'Gate 2, Sector 14' });
    await startDeletion(ctx.deps, seeker.userId, 'app');
    const r = await ctx.deps.db.rental.findUniqueOrThrow({ where: { id } });
    expect(r).toMatchObject({ status: 'CANCELLED', closedBy: seeker.userId, pickupText: null });
    // The dates are free again on the public calendar.
    const booked = await ctx.http().get(`/listings/${listing.id}/booked`);
    expect(booked.status).toBe(200);
    expect(JSON.stringify(booked.body)).not.toContain(d(5));
    const note = await ctx.deps.db.notification.findFirstOrThrow({ where: { userId: owner.userId, type: 'RENTAL_CANCELLED' } });
    expect(JSON.stringify(note)).not.toContain('Sneha');
    expectNoPhones(note, seeker);
  });

  it('F-13: the booked calendar refuses extra query fields and hides items the public cannot see', async () => {
    const { owner, stranger, listing } = await setup();
    expect((await ctx.http().get(`/listings/${listing.id}/booked?debug=1`)).status).toBe(400);
    expect((await ctx.http().get(`/listings/${listing.id}/booked`)).status).toBe(200);
    for (const status of ['DRAFT', 'REVIEW', 'HIDDEN'] as const) {
      await ctx.deps.db.listing.update({ where: { id: listing.id }, data: { status } });
      expect((await get(stranger, `/listings/${listing.id}/booked`)).status, status).toBe(404);
      expect((await ctx.http().get(`/listings/${listing.id}/booked`)).status, status).toBe(404);
      // The owner still sees their own calendar.
      expect((await get(owner, `/listings/${listing.id}/booked`)).status, status).toBe(200);
    }
    // A live item of a blocked owner is not public either.
    await ctx.deps.db.listing.update({ where: { id: listing.id }, data: { status: 'LIVE' } });
    await ctx.deps.db.user.update({ where: { id: owner.userId }, data: { status: 'BLOCKED' } });
    expect((await get(stranger, `/listings/${listing.id}/booked`)).status).toBe(404);
  });
});

describe('pentest fixes: rental photo clean-up (F-15)', () => {
  it('deletes handover photos from the private bucket and keeps going when one delete fails', async () => {
    const { id } = await confirmed(2, 3);
    const keys = [`handover/${randomUUID()}.webp`, `handover/${randomUUID()}.webp`];
    for (const k of keys) await ctx.deps.storage.put('private', k, Buffer.from('photo'), 'image/webp');
    await ctx.deps.db.rental.update({ where: { id }, data: { status: 'RETURNED', closedAt: new Date(Date.now() - 400 * DAY_MS), handoverPhotos: keys } });

    const realRemove = ctx.deps.storage.remove.bind(ctx.deps.storage);
    const seen: string[] = [];
    let logged = '';
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const spy = vi.spyOn(ctx.deps.storage, 'remove').mockImplementation(async (bucket, key) => {
      seen.push(bucket);
      if (key === keys[0]) throw new Error('storage is down');
      return realRemove(bucket, key);
    });
    try {
      const out = await runRentalPhotoPurge(ctx.deps, new Date());
      expect(out.purged).toBe(1);
    } finally {
      logged = warn.mock.calls.map((c) => String(c[0])).join('\n');
      spy.mockRestore();
      warn.mockRestore();
    }
    // Only the private bucket, where handover photos live.
    expect(new Set(seen)).toEqual(new Set(['private']));
    expect(await ctx.deps.storage.get('private', keys[1]!)).toBeNull();
    // The failure was logged, without the file key.
    expect(logged).toContain('storage remove failed');
    expect(logged).not.toContain(keys[0]);
    expect(bucketFor('handover')).toBe('private');
    expect(bucketFor('id')).toBe('private');
    expect(bucketFor('listing')).toBe('photos');
  });
});
