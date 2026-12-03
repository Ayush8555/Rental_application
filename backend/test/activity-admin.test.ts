import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { runRetention } from '../src/jobs/handlers.ts';
import { addDays } from '../src/lib/time.ts';
import {
  adminLogin, closeCtx, giveActivePlan, loginWithProfile, makeListing, resetDb, seedBasics, setReview, setupCtx,
  type AdminSessionInfo, type Ctx, type Session,
} from './helpers.ts';

let ctx: Ctx;
let base: Awaited<ReturnType<typeof seedBasics>>;
let admin: AdminSessionInfo;

beforeAll(async () => {
  ctx = await setupCtx();
});
afterAll(async () => closeCtx(ctx));
beforeEach(async () => {
  await resetDb(ctx.deps);
  base = await seedBasics(ctx.deps);
  admin = await adminLogin(ctx);
});

// Activity is written without waiting; give it a moment to land.
async function activityOf(userId: string, n: number) {
  for (let i = 0; i < 40; i++) {
    const rows = await ctx.deps.db.userActivity.findMany({ where: { userId }, orderBy: { createdAt: 'asc' } });
    if (rows.length >= n) return rows;
    await new Promise((r) => setTimeout(r, 25));
  }
  return ctx.deps.db.userActivity.findMany({ where: { userId }, orderBy: { createdAt: 'asc' } });
}

async function seekerAndItem() {
  const owner = await loginWithProfile(ctx, base.city.id, 'Rahul Owner');
  const seeker = await loginWithProfile(ctx, base.city.id, 'Arjun Seeker');
  const item = await makeListing(ctx.deps, owner.userId, { cityId: base.city.id, areaId: base.area.id, categoryId: base.cameras.id, title: 'Sony A7 III body' });
  return { owner, seeker, item };
}

async function doThings(seeker: Session, itemId: string) {
  await ctx.http().get(`/listings?city=${base.city.id}&q=${encodeURIComponent('sony camera 9876543210')}`).set(seeker.auth);
  await ctx.http().get(`/listings/${itemId}`).set(seeker.auth);
  await ctx.http().post(`/favorites/${itemId}`).set(seeker.auth);
  const chat = await ctx.http().post('/chats').set(seeker.auth).send({ listingId: itemId });
  expect(chat.status).toBe(200);
  return chat.body.id as string;
}

describe('user activity', () => {
  it('records login, search, view, save and chat, without phone numbers', async () => {
    const { seeker, item } = await seekerAndItem();
    await doThings(seeker, item.id);
    const rows = await activityOf(seeker.userId, 5);
    const types = rows.map((r) => r.type);
    expect(types).toEqual(expect.arrayContaining(['LOGIN', 'SEARCH', 'VIEW_ITEM', 'SAVE_ITEM', 'CHAT_START']));
    const search = rows.find((r) => r.type === 'SEARCH')!;
    expect(search.query).toBe('sony camera #');
    expect(JSON.stringify(rows)).not.toContain('9876543210');
    expect(JSON.stringify(rows)).not.toContain(seeker.phone);
  });

  it('admin sees the timeline, interests and chats; output has no phone or message text', async () => {
    const { seeker, owner, item } = await seekerAndItem();
    const chatId = await doThings(seeker, item.id);
    await ctx.http().post(`/chats/${chatId}/messages`).set(seeker.auth).send({ clientId: crypto.randomUUID(), text: 'Is it free this Sunday?' });
    await activityOf(seeker.userId, 5);

    const t = await ctx.http().get(`/admin/users/${seeker.userId}/activity`).set(admin.headers);
    expect(t.status).toBe(200);
    expect(t.body.total).toBeGreaterThanOrEqual(5);
    const view = t.body.items.find((i: { type: string }) => i.type === 'VIEW_ITEM');
    expect(view.listing.title).toBe('Sony A7 III body');
    expect(view.other).toEqual({ id: owner.userId, name: 'Rahul Owner' });
    expect(Object.keys(t.body.items[0]).sort()).toEqual(['at', 'category', 'device', 'id', 'listing', 'other', 'query', 'resultCount', 'type']);

    const only = await ctx.http().get(`/admin/users/${seeker.userId}/activity?type=SEARCH`).set(admin.headers);
    expect(only.body.items.every((i: { type: string }) => i.type === 'SEARCH')).toBe(true);

    const i = await ctx.http().get(`/admin/users/${seeker.userId}/interests`).set(admin.headers);
    expect(i.status).toBe(200);
    expect(i.body.items[0]).toMatchObject({ listing: { id: item.id }, saved: true, chatted: true, views: 1 });
    expect(i.body.items[0].owner.name).toBe('Rahul Owner');
    expect(i.body.topSearches[0]).toMatchObject({ query: 'sony camera #', count: 1 });
    expect(i.body.last30.logins).toBe(1);

    const c = await ctx.http().get(`/admin/users/${owner.userId}/chats`).set(admin.headers);
    expect(c.status).toBe(200);
    expect(c.body.items[0]).toMatchObject({ id: chatId, role: 'OWNER', other: { id: seeker.userId, name: 'Arjun Seeker' }, messages: 1, reported: false });
    const all = JSON.stringify([t.body, i.body, c.body]);
    expect(all).not.toContain('Is it free');
    expect(all).not.toContain(seeker.phone);
    expect(all).not.toContain(owner.phone);
  });

  it('app users and signed-out callers cannot read anyone’s activity', async () => {
    const { seeker, owner } = await seekerAndItem();
    for (const path of ['activity', 'interests', 'chats']) {
      expect((await ctx.http().get(`/admin/users/${owner.userId}/${path}`).set(seeker.auth)).status).toBeGreaterThanOrEqual(401);
      expect((await ctx.http().get(`/admin/users/${owner.userId}/${path}`)).status).toBe(401);
    }
    expect((await ctx.http().get(`/admin/users/${owner.userId}/activity?pageSize=51`).set(admin.headers)).status).toBe(400);
    expect((await ctx.http().get(`/admin/users/${owner.userId}/activity?type=NOPE`).set(admin.headers)).status).toBe(400);
    expect((await ctx.http().get(`/admin/users/${crypto.randomUUID()}/activity`).set(admin.headers)).status).toBe(404);
  });

  it('old activity is removed after 180 days', async () => {
    const { seeker } = await seekerAndItem();
    await activityOf(seeker.userId, 1);
    await ctx.deps.db.userActivity.create({ data: { userId: seeker.userId, type: 'SEARCH', query: 'old', createdAt: addDays(new Date(), -181) } });
    await runRetention(ctx.deps);
    const left = await ctx.deps.db.userActivity.findMany({ where: { userId: seeker.userId } });
    expect(left.some((r) => r.query === 'old')).toBe(false);
    expect(left.length).toBeGreaterThan(0);
  });
});

describe('reading chats (option A: reported chats only)', () => {
  it('a chat nobody reported cannot be opened, even by a Super admin', async () => {
    const { seeker, item } = await seekerAndItem();
    const chatId = await doThings(seeker, item.id);
    const sup = await adminLogin(ctx, 'SUPER_ADMIN');
    const r = await ctx.http().post(`/admin/chats/${chatId}/read`).set(sup.headers).send({ why: 'Checking a complaint' });
    expect(r.status).toBe(403);
    expect(r.body.error.code).toBe('CHAT_NOT_REPORTED');
  });

  it('reporting another item of the same owner does not open this chat', async () => {
    const { seeker, owner, item } = await seekerAndItem();
    const chatId = await doThings(seeker, item.id);
    const other = await makeListing(ctx.deps, owner.userId, { cityId: base.city.id, areaId: base.area.id, categoryId: base.cameras.id, title: 'Tripod stand' });
    expect((await ctx.http().post('/reports').set(seeker.auth).send({ listingId: other.id, reason: 'WRONG_PRICE' })).status).toBe(200);
    const sup = await adminLogin(ctx, 'SUPER_ADMIN');
    expect((await ctx.http().post(`/admin/chats/${chatId}/read`).set(sup.headers).send({ why: 'Checking a complaint' })).status).toBe(403);
    // Reporting the person opens every chat between the two of them.
    expect((await ctx.http().post('/reports').set(seeker.auth).send({ userId: owner.userId, reason: 'OFFENSIVE' })).status).toBe(200);
    expect((await ctx.http().post(`/admin/chats/${chatId}/read`).set(sup.headers).send({ why: 'Checking a complaint' })).status).toBe(200);
  });

  it('after a report, a Super admin can read it with a reason; it is audited; a normal admin cannot', async () => {
    const { seeker, owner, item } = await seekerAndItem();
    const chatId = await doThings(seeker, item.id);
    await ctx.http().post(`/chats/${chatId}/messages`).set(owner.auth).send({ clientId: crypto.randomUUID(), text: 'Pay 2000 advance first please' });
    const rep = await ctx.http().post('/reports').set(seeker.auth).send({ listingId: item.id, reason: 'ADVANCE_PAYMENT' });
    expect(rep.status).toBe(200);

    const list = await ctx.http().get(`/admin/users/${seeker.userId}/chats`).set(admin.headers);
    expect(list.body.items[0].reported).toBe(true);

    expect((await ctx.http().post(`/admin/chats/${chatId}/read`).set(admin.headers).send({ why: 'Checking a complaint' })).status).toBe(403);
    const sup = await adminLogin(ctx, 'SUPER_ADMIN');
    expect((await ctx.http().post(`/admin/chats/${chatId}/read`).set(sup.headers).send({})).status).toBe(400);
    expect((await ctx.http().post(`/admin/chats/${chatId}/read`).set(sup.headers).send({ why: 'Checking a complaint', extra: 1 })).status).toBe(400);
    const r = await ctx.http().post(`/admin/chats/${chatId}/read`).set(sup.headers).send({ why: 'Advance payment report' });
    expect(r.status).toBe(200);
    expect(r.body.items.map((m: { from: string; text: string }) => [m.from, m.text])).toEqual([['OWNER', 'Pay 2000 advance first please']]);
    expect(JSON.stringify(r.body)).not.toContain(owner.phone);
    const log = await ctx.deps.db.auditLog.findFirstOrThrow({ where: { action: 'chat.read', entityId: chatId } });
    expect(log.actorId).toBe(sup.id);
    expect(log.after).toMatchObject({ why: 'Advance payment report' });
  });
});

describe('items wait for admin approval', () => {
  const upload = async (userId: string) => {
    const u = await ctx.deps.db.upload.create({
      data: { userId, purpose: 'listing', rawKey: `raw/listing/${crypto.randomUUID()}`, finalKey: `listing/${crypto.randomUUID()}.webp`, status: 'READY', width: 800, height: 600, hash: 'h', dhash: crypto.randomUUID().replace(/-/g, '').slice(0, 16), expiresAt: new Date(Date.now() + 86_400_000) },
    });
    return u.id;
  };
  const item = (imageIds: string[]) => ({
    title: 'Canon 1500D with 18-55 lens', description: 'Used for two weddings, all good. Comes with bag and 32GB card.',
    categoryId: base.cameras.id, areaId: base.area.id, rentDay: 450, deposit: 5000, condition: 'GOOD', imageIds, submit: true,
  });

  it('new item is hidden until approved; a big edit sends it back; a small edit does not', async () => {
    const s = await loginWithProfile(ctx, base.city.id);
    await giveActivePlan(ctx.deps, s.userId);
    await ctx.deps.db.user.update({ where: { id: s.userId }, data: { createdAt: addDays(new Date(), -3) } });
    const created = await ctx.http().post('/listings').set(s.auth).send(item([await upload(s.userId)]));
    expect(created.body.listing.status).toBe('REVIEW');
    const id = created.body.listing.id as string;
    const other = await loginWithProfile(ctx, base.city.id, 'Other Person');
    expect((await ctx.http().get(`/listings/${id}`).set(other.auth)).status).toBe(404);
    expect((await ctx.http().get(`/listings?city=${base.city.id}`).set(other.auth)).body.items).toHaveLength(0);

    // The owner cannot approve their own item through the app.
    expect((await ctx.http().post(`/admin/listings/${id}/action`).set(s.auth).send({ action: 'approve' })).status).toBeGreaterThanOrEqual(401);
    const ok = await ctx.http().post(`/admin/listings/${id}/action`).set(admin.headers).send({ action: 'approve' });
    expect(ok.status).toBe(200);
    expect((await ctx.http().get(`/listings/${id}`).set(other.auth)).status).toBe(200);

    const small = await ctx.http().patch(`/listings/${id}`).set(s.auth).send({ deposit: 6000 });
    expect(small.body.listing.status).toBe('LIVE');
    const big = await ctx.http().patch(`/listings/${id}`).set(s.auth).send({ title: 'Canon 1500D with two lenses' });
    expect(big.body.listing.status).toBe('REVIEW');
    expect((await ctx.http().get(`/listings/${id}`).set(other.auth)).status).toBe(404);
  });

  it('with review switched off by the admin, items go live at once', async () => {
    await setReview(ctx.deps, false);
    const s = await loginWithProfile(ctx, base.city.id);
    await giveActivePlan(ctx.deps, s.userId);
    await ctx.deps.db.user.update({ where: { id: s.userId }, data: { createdAt: addDays(new Date(), -3) } });
    const created = await ctx.http().post('/listings').set(s.auth).send(item([await upload(s.userId)]));
    expect(created.body.listing.status).toBe('LIVE');
  });
});

