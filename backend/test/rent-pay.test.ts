import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { AGREEMENT_VERSION } from '../src/modules/rental-agreement.ts';
import { runAccountDeletion } from '../src/jobs/handlers.ts';
import { DAY_MS, istDay } from '../src/lib/time.ts';
import { closeCtx, expectNoPhones, login, makeListing, resetDb, seedBasics, setupCtx, type Ctx, type Session } from './helpers.ts';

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
const post = (s: Session, path: string, body: Record<string, unknown> = {}) => ctx.http().post(path).set(s.auth).send(body);
const get = (s: Session, path: string) => ctx.http().get(path).set(s.auth);

async function photo(userId: string) {
  const id = randomUUID();
  await ctx.deps.db.upload.create({
    data: {
      id, userId, purpose: 'handover', rawKey: `raw/handover/${id}`, finalKey: `handover/${id}.webp`, status: 'READY', width: 800, height: 600, hash: 'h',
      dhash: randomUUID().replace(/-/g, '').slice(0, 16), expiresAt: new Date(Date.now() + DAY_MS),
    },
  });
  return id;
}

/** Owner Rahul with a UPI ID, renter Sneha, a proposed rental (start `start` days from today). */
async function setup(opts: { start?: number; deposit?: number; upi?: boolean } = {}) {
  const owner = await login(ctx);
  const seeker = await login(ctx);
  const stranger = await login(ctx);
  await ctx.deps.db.user.update({ where: { id: owner.userId }, data: { name: 'Rahul Srivastava', cityId: base.city.id } });
  await ctx.deps.db.user.update({ where: { id: seeker.userId }, data: { name: 'Sneha Kapoor', cityId: base.city.id } });
  if (opts.upi !== false) expect((await ctx.http().put('/me/payout').set(owner.auth).send({ upi: 'rahul.rents@okaxis', name: 'Rahul Srivastava' })).status).toBe(200);
  const listing = await makeListing(ctx.deps, owner.userId, { cityId: base.city.id, areaId: base.area.id, categoryId: base.cameras.id, title: 'JBL PartyBox 110 speaker' });
  const chatId = (await post(seeker, '/chats', { listingId: listing.id })).body.id as string;
  const start = opts.start ?? 0;
  const p = await post(owner, `/chats/${chatId}/rentals`, { startDate: d(start), endDate: d(start + 1), rentPaise: 120_000, depositPaise: opts.deposit ?? 200_000, note: 'Pick up from Gomti Nagar gate' });
  expect(p.status).toBe(200);
  return { owner, seeker, stranger, listing, chatId, id: p.body.id as string };
}

describe('rental agreement', () => {
  it('confirming needs the renter to agree to the current version; the record keeps names, amounts and a fingerprint', async () => {
    const { owner, seeker, stranger, id } = await setup();
    // The renter reads it first; so can the owner; nobody else.
    const read = await get(seeker, `/rentals/${id}/agreement`);
    expect(read.status).toBe(200);
    expect(read.body).toMatchObject({ version: AGREEMENT_VERSION, lister: { name: 'Rahul Srivastava' }, renter: { name: 'Sneha Kapoor' }, rentPaise: 120_000, depositPaise: 200_000, agreedAt: null });
    expect(read.body.terms.length).toBeGreaterThan(5);
    expectNoPhones(read.body, owner, seeker, stranger);
    expect((await get(owner, `/rentals/${id}/agreement`)).status).toBe(200);
    expect((await get(stranger, `/rentals/${id}/agreement`)).status).toBe(404);

    expect((await post(seeker, `/rentals/${id}/confirm`)).status).toBe(400);
    expect((await post(seeker, `/rentals/${id}/confirm`, { agree: false, agreementVersion: AGREEMENT_VERSION })).status).toBe(400);
    expect((await post(seeker, `/rentals/${id}/confirm`, { agree: true, agreementVersion: 'RA-2020-01' })).body.error.code).toBe('AGREEMENT_CHANGED');
    expect((await post(seeker, `/rentals/${id}/confirm`, { ...AGREE, extra: 1 })).status).toBe(400);
    const c = await post(seeker, `/rentals/${id}/confirm`, AGREE);
    expect(c.status).toBe(200);
    expect(c.body.agreement).toMatchObject({ version: AGREEMENT_VERSION });
    expect(c.body.can.agreement).toBe(true);
    const row = await ctx.deps.db.rental.findUniqueOrThrow({ where: { id } });
    expect(row.agreementHash).toMatch(/^[0-9a-f]{64}$/);
    expect(row.agreementData).toMatchObject({ lister: { name: 'Rahul Srivastava' }, renter: { name: 'Sneha Kapoor' }, item: 'JBL PartyBox 110 speaker', rentPaise: 120_000 });
    // Changing the item title later does not change what was agreed.
    await ctx.deps.db.listing.update({ where: { id: row.listingId }, data: { title: 'Renamed' } });
    expect((await get(seeker, `/rentals/${id}/agreement`)).body.item).toBe('JBL PartyBox 110 speaker');
  });

  it('a deleted account’s name is removed from agreements it was part of', async () => {
    const { seeker, id } = await setup();
    await post(seeker, `/rentals/${id}/confirm`, AGREE);
    await ctx.deps.db.deletionRequest.create({ data: { userId: seeker.userId, source: 'app', dueAt: new Date(Date.now() - 1000), requestedAt: new Date(Date.now() - 2 * DAY_MS) } });
    await runAccountDeletion(ctx.deps);
    const row = await ctx.deps.db.rental.findUniqueOrThrow({ where: { id } });
    expect(row.agreementData).toMatchObject({ renter: { name: 'Deleted account' }, lister: { name: 'Rahul Srivastava' } });
  });
});

describe('lister UPI ID', () => {
  it('saves a UPI ID without a phone number; only the lister sees it on /me/payout', async () => {
    const a = await login(ctx);
    const b = await login(ctx);
    const put = (body: Record<string, unknown>) => ctx.http().put('/me/payout').set(a.auth).send(body);
    expect((await put({ upi: '9812345671@ybl', name: 'Rahul' })).body.error.code).toBe('UPI_HAS_NUMBER');
    expect((await put({ upi: 'rahul98123456@ybl', name: 'Rahul' })).body.error.code).toBe('UPI_HAS_NUMBER');
    expect((await put({ upi: 'not a upi', name: 'Rahul' })).status).toBe(400);
    expect((await put({ upi: 'rahul@okaxis', name: 'Rahul', isAdmin: true })).status).toBe(400);
    expect((await put({ upi: 'Rahul.Rents@OkAxis', name: 'Rahul S' })).body).toMatchObject({ upi: 'rahul.rents@okaxis', name: 'Rahul S' });
    expect((await get(a, '/me/payout')).body.upi).toBe('rahul.rents@okaxis');
    expect((await get(b, '/me/payout')).body.upi).toBeNull();
    expect((await ctx.http().get('/me/payout')).status).toBe(401);
    expect((await ctx.http().delete('/me/payout').set(a.auth)).body.upi).toBeNull();
  });
});

describe('rent and deposit payments', () => {
  it('paying opens on pickup day; the UPI ID goes only to this renter', async () => {
    const early = await setup({ start: 3 });
    await post(early.seeker, `/rentals/${early.id}/confirm`, AGREE);
    const shut = await get(early.seeker, `/rentals/${early.id}/pay`);
    expect(shut.body).toMatchObject({ open: false, upi: null, opensOn: d(2) });
    expect(shut.body.lines.every((l: { upiLink: string | null }) => l.upiLink === null)).toBe(true);
    expect((await post(early.seeker, `/rentals/${early.id}/payments/rent/paid`)).body.error.code).toBe('PAY_NOT_OPEN');
    expect((await post(early.owner, `/rentals/${early.id}/payments/rent/received`, { method: 'CASH' })).body.error.code).toBe('PAY_NOT_OPEN');

    const { owner, seeker, stranger, id } = await setup();
    await post(seeker, `/rentals/${id}/confirm`, AGREE);
    const pay = await get(seeker, `/rentals/${id}/pay`);
    expect(pay.body).toMatchObject({ open: true, upi: { id: 'rahul.rents@okaxis', name: 'Rahul Srivastava' }, listerName: 'Rahul' });
    expect(pay.body.lines).toHaveLength(2);
    expect(pay.body.lines[0]).toMatchObject({ kind: 'RENT', amountPaise: 120_000, status: 'DUE' });
    expect(pay.body.lines[0].upiLink).toContain('pa=rahul.rents%40okaxis');
    expect(pay.body.lines[0].upiLink).toContain('am=1200');
    expect(pay.body.lines[1].upiLink).toContain('am=2000');
    expect((await get(owner, `/rentals/${id}/pay`)).body.error.code).toBe('SEEKER_ONLY');
    expect((await get(stranger, `/rentals/${id}/pay`)).status).toBe(404);
    // A proposal that is not confirmed is not payable.
    expect((await get(seeker, `/rentals/${id}`)).body.can.pay).toBe(true);
  });

  it('UPI: renter says paid, lister checks; not received, then received; receipt number given once', async () => {
    const { owner, seeker, stranger, id } = await setup();
    await post(seeker, `/rentals/${id}/confirm`, AGREE);
    expect((await post(seeker, `/rentals/${id}/payments/rent/paid`, { utr: '1234' })).status).toBe(400);
    expect((await post(seeker, `/rentals/${id}/payments/fees/paid`)).status).toBe(400);
    expect((await post(stranger, `/rentals/${id}/payments/rent/paid`)).status).toBe(404);
    expect((await post(owner, `/rentals/${id}/payments/rent/paid`)).body.error.code).toBe('SEEKER_ONLY');

    const claimed = await post(seeker, `/rentals/${id}/payments/rent/paid`, { utr: '412398765432' });
    expect(claimed.status).toBe(200);
    expect(claimed.body.payments[0]).toMatchObject({ kind: 'RENT', status: 'CLAIMED', method: 'UPI', utrLast4: '5432' });
    expect(JSON.stringify(claimed.body)).not.toContain('412398765432');
    expect(await ctx.deps.db.notification.count({ where: { userId: owner.userId, type: 'PAYMENT_CLAIMED' } })).toBe(1);

    // Only the owner confirms money reached them.
    expect((await post(seeker, `/rentals/${id}/payments/rent/received`, { method: 'UPI' })).body.error.code).toBe('OWNER_ONLY');
    expect((await post(stranger, `/rentals/${id}/payments/rent/received`, { method: 'UPI' })).status).toBe(404);
    const no = await post(owner, `/rentals/${id}/payments/rent/not-received`);
    expect(no.body.payments[0].status).toBe('NOT_RECEIVED');
    expect(await ctx.deps.db.notification.count({ where: { userId: seeker.userId, type: 'PAYMENT_NOT_RECEIVED' } })).toBe(1);
    expect((await post(owner, `/rentals/${id}/payments/rent/not-received`)).body.error.code).toBe('BAD_STATE');

    await post(seeker, `/rentals/${id}/payments/rent/paid`, { utr: '412398765433' });
    expect((await post(owner, `/rentals/${id}/payments/rent/received`, { method: 'BANK' })).status).toBe(400);
    const [a, b] = await Promise.all([post(owner, `/rentals/${id}/payments/rent/received`, { method: 'UPI' }), post(owner, `/rentals/${id}/payments/rent/received`, { method: 'UPI' })]);
    expect([a.status, b.status].sort()).toEqual([200, 409]);
    const r = await get(seeker, `/rentals/${id}`);
    expect(r.body.payments[0]).toMatchObject({ status: 'RECEIVED', method: 'UPI', utrLast4: '5433' });
    expect(r.body.receiptNo).toMatch(/^QKR-\d{4}-[2-9A-Z]{6}$/);
    expect(r.body.can.receipt).toBe(true);
    expect(await ctx.deps.db.notification.count({ where: { userId: seeker.userId, type: 'RENT_RECEIVED' } })).toBe(1);
    // Renter can no longer claim rent that is received.
    expect((await post(seeker, `/rentals/${id}/payments/rent/paid`)).body.error.code).toBe('ALREADY_PAID');
  });

  it('cash: lister marks it without a claim; a lister with no UPI ID is cash-only; deposit is its own line', async () => {
    const { owner, seeker, id } = await setup({ upi: false });
    await post(seeker, `/rentals/${id}/confirm`, AGREE);
    const pay = await get(seeker, `/rentals/${id}/pay`);
    expect(pay.body.upi).toBeNull();
    expect((await post(seeker, `/rentals/${id}/payments/rent/paid`)).body.error.code).toBe('NO_UPI');
    const dep = await post(owner, `/rentals/${id}/payments/deposit/received`, { method: 'CASH' });
    expect(dep.body.payments[1]).toMatchObject({ kind: 'DEPOSIT', status: 'RECEIVED', method: 'CASH', amountPaise: 200_000 });
    // Deposit alone gives no receipt; rent does.
    expect(dep.body.receiptNo).toBeNull();
    const rent = await post(owner, `/rentals/${id}/payments/rent/received`, { method: 'CASH' });
    expect(rent.body.receiptNo).not.toBeNull();
    expect(rent.body.can.markPaid).toBe(false);

    // No deposit: no deposit line and nothing to mark.
    const x = await setup({ deposit: 0 });
    await post(x.seeker, `/rentals/${x.id}/confirm`, AGREE);
    expect((await get(x.seeker, `/rentals/${x.id}/pay`)).body.lines).toHaveLength(1);
    expect((await post(x.owner, `/rentals/${x.id}/payments/deposit/received`, { method: 'CASH' })).body.error.code).toBe('NOTHING_DUE');

    // After return the deposit is settled, so an unrecorded one is no longer asked for;
    // one already recorded still shows.
    const y = await setup();
    await post(y.seeker, `/rentals/${y.id}/confirm`, AGREE);
    await ctx.deps.db.rental.update({ where: { id: y.id }, data: { status: 'RETURNED', returnedAt: new Date(), depositReturned: true } });
    const back = await get(y.owner, `/rentals/${y.id}`);
    expect(back.body.payments.map((p: { kind: string }) => p.kind)).toEqual(['RENT']);
    expect((await post(y.owner, `/rentals/${y.id}/payments/deposit/received`, { method: 'CASH' })).body.error.code).toBe('NOTHING_DUE');
    await ctx.deps.db.rental.update({ where: { id }, data: { status: 'RETURNED', returnedAt: new Date(), depositReturned: true } });
    expect((await get(owner, `/rentals/${id}`)).body.payments.map((p: { kind: string }) => p.kind)).toEqual(['RENT', 'DEPOSIT']);
  });
});

describe('agreement and receipt PDFs', () => {
  it('a short link for the two people only; the file is a PDF; tampered or expired links fail', async () => {
    const { owner, seeker, stranger, id } = await setup();
    expect((await post(seeker, `/rentals/${id}/documents/agreement/link`)).body.error.code).toBe('NO_DOCUMENT');
    await post(seeker, `/rentals/${id}/confirm`, AGREE);
    expect((await post(seeker, `/rentals/${id}/documents/receipt/link`)).body.error.code).toBe('NO_DOCUMENT');
    expect((await post(stranger, `/rentals/${id}/documents/agreement/link`)).status).toBe(404);
    expect((await post(seeker, `/rentals/${id}/documents/invoice/link`)).status).toBe(400);
    expect((await ctx.http().post(`/rentals/${id}/documents/agreement/link`).send({})).status).toBe(401);

    const link = await post(seeker, `/rentals/${id}/documents/agreement/link`);
    expect(link.status).toBe(200);
    expect(link.body.fileName).toMatch(/^Quickett-agreement-QK-[0-9A-F]{8}\.pdf$/);
    const path = new URL(link.body.url).pathname;
    const file = await ctx.http().get(path).buffer(true).parse((res, cb) => {
      const chunks: Buffer[] = [];
      res.on('data', (c: Buffer) => chunks.push(c));
      res.on('end', () => cb(null, Buffer.concat(chunks)));
    });
    expect(file.status).toBe(200);
    expect(file.headers['content-type']).toBe('application/pdf');
    expect(file.headers['cache-control']).toBe('private, no-store');
    expect((file.body as Buffer).subarray(0, 4).toString()).toBe('%PDF');

    // Someone changes the rental id in the link: signature no longer matches.
    const [payload, sig] = path.split('/').pop()!.split('.') as [string, string];
    const forged = Buffer.from(Buffer.from(payload, 'base64url').toString().replace(id, randomUUID())).toString('base64url');
    expect((await ctx.http().get(`/docs/${forged}.${sig}`)).status).toBe(404);
    // Expired.
    const old = Buffer.from(`${id}.agreement.${seeker.userId}.${Math.floor(Date.now() / 1000) - 5}`).toString('base64url');
    expect((await ctx.http().get(`/docs/${old}.${sig}`)).status).toBe(404);

    // Receipt after the rent is received, for the owner too.
    await post(owner, `/rentals/${id}/payments/rent/received`, { method: 'CASH' });
    const rl = await post(owner, `/rentals/${id}/documents/receipt/link`);
    expect(rl.body.fileName).toMatch(/^Quickett-receipt-QKR-/);
    expect((await ctx.http().get(new URL(rl.body.url).pathname)).status).toBe(200);
  });
});

describe('trust level', () => {
  it('New -> Rising -> Trusted from five plain checks; public pages show level and facts only', async () => {
    const owner = await login(ctx);
    await ctx.deps.db.user.update({ where: { id: owner.userId }, data: { name: 'Rahul Srivastava' } });
    const mine = await get(owner, '/me/trust');
    expect(mine.body).toMatchObject({ level: 'NEW', strength: 0 });
    expect(mine.body.checks.map((c: { key: string }) => c.key)).toEqual(['ID', 'RENTALS', 'RATING', 'REPLIES', 'MEMBER']);

    await ctx.deps.db.user.update({ where: { id: owner.userId }, data: { idVerified: true, createdAt: new Date(Date.now() - 40 * DAY_MS) } });
    expect((await get(owner, '/me/trust')).body).toMatchObject({ level: 'RISING', strength: 40 });

    // Three finished rentals, good ratings, fast replies.
    const listing = await makeListing(ctx.deps, owner.userId, { cityId: base.city.id, areaId: base.area.id, categoryId: base.cameras.id });
    for (let i = 0; i < 3; i++) {
      const s = await login(ctx);
      await ctx.deps.db.rental.create({ data: { listingId: listing.id, ownerId: owner.userId, seekerId: s.userId, startDate: new Date(`${d(-20 - i * 3)}T00:00:00Z`), endDate: new Date(`${d(-19 - i * 3)}T00:00:00Z`), rentPaise: 50_000, status: 'RETURNED', returnedAt: new Date() } });
    }
    await ctx.deps.db.user.update({ where: { id: owner.userId }, data: { ratingSum: 14, ratingCount: 3, replyRate: 90, replyMinutes: 12 } });
    const t = await get(owner, '/me/trust');
    expect(t.body).toMatchObject({ level: 'TRUSTED', strength: 100 });

    const item = await ctx.http().get(`/listings/${listing.id}`);
    expect(item.body.owner.trust).toMatchObject({ level: 'TRUSTED', facts: { verified: true, rentalsDone: 3, rating: { avg: 4.7, count: 3 }, replyRate: 90 } });
    expect(item.body.owner.trust.checks).toBeUndefined();
    expect((await ctx.http().get('/me/trust')).status).toBe(401);
  });
});

describe('earnings', () => {
  it('this month’s received rent, by method; top items, never-rented items and unpaid bookings; mine only', async () => {
    const { owner, seeker, stranger, id, listing } = await setup();
    await post(seeker, `/rentals/${id}/confirm`, AGREE);
    await post(owner, `/rentals/${id}/handover`, { photoIds: [await photo(owner.userId), await photo(owner.userId)] });
    await post(owner, `/rentals/${id}/payments/rent/received`, { method: 'CASH' });
    await post(owner, `/rentals/${id}/payments/deposit/received`, { method: 'CASH' });
    // An item listed a month ago that nobody booked.
    const idle = await makeListing(ctx.deps, owner.userId, { cityId: base.city.id, areaId: base.area.id, categoryId: base.cameras.id, title: 'Tripod stand' });
    await ctx.deps.db.listing.update({ where: { id: idle.id }, data: { publishedAt: new Date(Date.now() - 30 * DAY_MS), viewCount: 41 } });
    // A second booking, handed over, rent not marked.
    const other = await login(ctx);
    const chat2 = (await post(other, '/chats', { listingId: listing.id })).body.id as string;
    const p2 = (await post(owner, `/chats/${chat2}/rentals`, { startDate: d(2), endDate: d(3), rentPaise: 80_000 })).body.id as string;
    await post(other, `/rentals/${p2}/confirm`, AGREE);
    await ctx.deps.db.rental.update({ where: { id: p2 }, data: { status: 'ACTIVE', handedAt: new Date() } });

    const e = await get(owner, '/me/earnings');
    expect(e.status).toBe(200);
    expect(e.body).toMatchObject({ month: istDay().slice(0, 7), earnedPaise: 120_000, cashPaise: 120_000, upiPaise: 0, rentals: 1 });
    expect(e.body.months).toHaveLength(6);
    expect(e.body.months[5].earnedPaise).toBe(120_000);
    expect(e.body.topItems[0]).toMatchObject({ id: listing.id, bookings: 2, earnedPaise: 120_000 });
    expect(e.body.idleItems.map((x: { id: string }) => x.id)).toEqual([idle.id]);
    expect(e.body.idleItems[0]).toMatchObject({ title: 'Tripod stand', views: 41, boosted: false });
    expect(e.body.unpaid).toHaveLength(1);
    expect(e.body.unpaid[0]).toMatchObject({ rentalId: p2, rentPaise: 80_000 });
    expectNoPhones(e.body, owner, seeker, other, stranger);

    // Someone else sees none of it; a past month is empty; bad input refused.
    const s = await get(stranger, '/me/earnings');
    expect(s.body).toMatchObject({ earnedPaise: 0, topItems: [], idleItems: [], unpaid: [] });
    expect((await get(owner, '/me/earnings?month=2025-01')).body.earnedPaise).toBe(0);
    expect((await get(owner, '/me/earnings?month=2026-13')).status).toBe(400);
    expect((await get(owner, '/me/earnings?month=2026-12&x=1')).status).toBe(400);
    expect((await ctx.http().get('/me/earnings')).status).toBe(401);
  });
});
