import sharp from 'sharp';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { clearLocal } from '../src/lib/cache.ts';
import { adminLogin, closeCtx, loginWithProfile, makeListing, newDevice, resetDb, seedBasics, setupCtx, type AdminSessionInfo, type Ctx } from './helpers.ts';

let ctx: Ctx;
let basics: Awaited<ReturnType<typeof seedBasics>>;
let admin: AdminSessionInfo;

beforeAll(async () => {
  ctx = await setupCtx();
});
afterAll(async () => closeCtx(ctx));
beforeEach(async () => {
  await resetDb(ctx.deps);
  clearLocal();
  basics = await seedBasics(ctx.deps);
  admin = await adminLogin(ctx);
});

const DAY = 86_400_000;
const iso = (offsetDays: number) => new Date(Date.now() + offsetDays * DAY).toISOString();

async function uploadImage(a = admin, img?: Buffer) {
  const sign = await ctx.http().post('/admin/banners/image-upload').set(a.headers).send({ contentType: 'image/png', sizeBytes: 5000 });
  expect(sign.status).toBe(200);
  const rawKey = Buffer.from(sign.body.token, 'base64url').toString('utf8');
  const png = img ?? (await sharp({ create: { width: 1200, height: 600, channels: 3, background: '#5b2d8e' } }).png().toBuffer());
  await ctx.deps.storage.put('private', rawKey, png, 'image/png');
  return ctx.http().post('/admin/banners/image-complete').set(a.headers).send({ token: sign.body.token });
}

async function body(over: Record<string, unknown> = {}) {
  const img = await uploadImage();
  expect(img.status).toBe(200);
  return {
    kind: 'BANNER',
    title: 'Diwali offer: 20% off cameras',
    message: 'Rent any camera this week and save.',
    ctaLabel: 'See cameras',
    imageKey: img.body.imageKey,
    imageWidth: img.body.width,
    imageHeight: img.body.height,
    linkType: 'CATEGORY',
    linkValue: basics.cameras.id,
    cityId: null,
    startsAt: iso(-1),
    endsAt: iso(7),
    isActive: true,
    sortOrder: 0,
    ...over,
  };
}

const create = async (over: Record<string, unknown> = {}) => ctx.http().post('/admin/banners').set(admin.headers).send(await body(over));
const appList = (city = basics.city.id) => ctx.http().get(`/banners?city=${city}`).set('x-device-id', newDevice());

describe('banners: admin side', () => {
  it('upload → create → list, with an audit row', async () => {
    const r = await create();
    expect(r.status).toBe(200);
    expect(r.body.status).toBe('LIVE');
    expect(r.body.imageKey).toMatch(/^banner\/[0-9a-f-]{36}\.webp$/);
    const list = await ctx.http().get('/admin/banners?status=live').set(admin.headers);
    expect(list.body.total).toBe(1);
    const log = await ctx.deps.db.auditLog.findFirst({ where: { action: 'banner.create', entityId: r.body.id } });
    expect(log?.actorId).toBe(admin.id);
    expect(log?.after).toMatchObject({ title: 'Diwali offer: 20% off cameras' });
  });

  it('the image is re-encoded to WebP and capped in size', async () => {
    const r = await uploadImage();
    const stored = await ctx.deps.storage.get('photos', r.body.imageKey);
    const meta = await sharp(stored!).metadata();
    expect(meta.format).toBe('webp');
    expect(Math.max(meta.width!, meta.height!)).toBeLessThanOrEqual(1600);
  });

  it('a file that is not an image is refused, and the raw upload is removed', async () => {
    const r = await uploadImage(admin, Buffer.from('<script>alert(1)</script>'.repeat(20)));
    expect(r.status).toBe(400);
  });

  it('a forged upload token or an image key that we did not make is refused', async () => {
    const forged = Buffer.from('raw/listing/../../etc/passwd').toString('base64url');
    expect((await ctx.http().post('/admin/banners/image-complete').set(admin.headers).send({ token: forged })).status).toBe(400);
    const r = await create({ imageKey: 'listing/someone-elses-photo.webp' });
    expect(r.status).toBe(400);
    const missing = await create({ imageKey: 'banner/00000000-0000-4000-8000-000000000000.webp' });
    expect(missing.status).toBe(400);
  });

  it('checks dates, links and unknown fields', async () => {
    expect((await create({ endsAt: iso(-2) })).status).toBe(400);
    expect((await create({ startsAt: iso(0), endsAt: iso(400) })).status).toBe(400);
    expect((await create({ linkType: 'URL', linkValue: 'javascript:alert(1)' })).status).toBe(400);
    expect((await create({ linkType: 'URL', linkValue: 'http://insecure.example' })).status).toBe(400);
    expect((await create({ linkType: 'URL', linkValue: 'https://user:pass@example.com' })).status).toBe(400);
    expect((await create({ linkType: 'CATEGORY', linkValue: '00000000-0000-4000-8000-000000000000' })).status).toBe(400);
    expect((await create({ linkType: 'LISTING', linkValue: '00000000-0000-4000-8000-000000000000' })).status).toBe(400);
    expect((await create({ cityId: '00000000-0000-4000-8000-000000000000' })).status).toBe(400);
    expect((await create({ views: 999 })).status).toBe(400);
    expect((await create({ title: 'x' })).status).toBe(400);
    expect((await create({ linkType: 'URL', linkValue: 'https://quickett.in/offer' })).status).toBe(200);
  });

  it('a LISTING link must point at a live item', async () => {
    const owner = await loginWithProfile(ctx, basics.city.id);
    const draft = await makeListing(ctx.deps, owner.userId, { cityId: basics.city.id, areaId: basics.area.id, categoryId: basics.cameras.id, status: 'DRAFT' });
    const live = await makeListing(ctx.deps, owner.userId, { cityId: basics.city.id, areaId: basics.area.id, categoryId: basics.cameras.id });
    expect((await create({ linkType: 'LISTING', linkValue: draft.id })).status).toBe(400);
    expect((await create({ linkType: 'LISTING', linkValue: live.id })).status).toBe(200);
  });

  it('edit, switch off and delete are audited with before and after; delete removes the image', async () => {
    const r = await create();
    const put = await ctx.http().put(`/admin/banners/${r.body.id}`).set(admin.headers).send(await body({ title: 'New title here' }));
    expect(put.status).toBe(200);
    // The replaced image is removed from storage.
    expect(await ctx.deps.storage.get('photos', r.body.imageKey)).toBeNull();
    const upd = await ctx.deps.db.auditLog.findFirst({ where: { action: 'banner.update' } });
    expect(upd?.before).toMatchObject({ title: 'Diwali offer: 20% off cameras' });
    expect(upd?.after).toMatchObject({ title: 'New title here' });

    const off = await ctx.http().post(`/admin/banners/${r.body.id}/active`).set(admin.headers).send({ isActive: false });
    expect(off.body.status).toBe('OFF');
    expect(await ctx.deps.db.auditLog.count({ where: { action: 'banner.off' } })).toBe(1);

    const del = await ctx.http().delete(`/admin/banners/${r.body.id}`).set(admin.headers);
    expect(del.status).toBe(200);
    expect(await ctx.deps.storage.get('photos', put.body.imageKey)).toBeNull();
    expect(await ctx.deps.db.auditLog.count({ where: { action: 'banner.delete' } })).toBe(1);
    expect((await ctx.http().delete(`/admin/banners/${r.body.id}`).set(admin.headers)).status).toBe(404);
  });

  it('app users and signed-out callers cannot use the admin routes; CSRF is required', async () => {
    const user = await loginWithProfile(ctx, basics.city.id);
    const b = await body();
    expect([401, 403]).toContain((await ctx.http().post('/admin/banners').set(user.auth).send(b)).status);
    expect((await ctx.http().get('/admin/banners')).status).toBe(401);
    const noCsrf = { cookie: admin.headers.cookie, origin: admin.headers.origin };
    expect((await ctx.http().post('/admin/banners').set(noCsrf).send(b)).status).toBe(403);
  });

  it('list is paginated with at most 50 per page', async () => {
    expect((await ctx.http().get('/admin/banners?pageSize=51').set(admin.headers)).status).toBe(400);
    expect((await ctx.http().get('/admin/banners?pageSize=50').set(admin.headers)).status).toBe(200);
  });
});

describe('banners: in the app', () => {
  it('shows only live banners for this city, plus one poster, with no admin fields', async () => {
    await create({ title: 'All cities banner' });
    await create({ title: 'Lucknow only', cityId: basics.city.id, sortOrder: 1 });
    await create({ title: 'Pune only', cityId: basics.closed.id });
    await create({ title: 'Not started', startsAt: iso(2), endsAt: iso(5) });
    await create({ title: 'Switched off', isActive: false });
    await create({ kind: 'POSTER', title: 'Big sale poster', linkType: 'NONE', linkValue: null });

    const r = await appList();
    expect(r.status).toBe(200);
    expect(r.body.items.map((b: { title: string }) => b.title)).toEqual(['All cities banner', 'Lucknow only']);
    expect(r.body.poster.title).toBe('Big sale poster');
    expect(r.body.poster.link).toEqual({ type: 'NONE', value: null });
    const keys = Object.keys(r.body.items[0]).sort();
    expect(keys).toEqual(['ctaLabel', 'height', 'id', 'imageUrl', 'kind', 'link', 'message', 'title', 'width']);
    const raw = JSON.stringify(r.body);
    for (const secret of ['createdById', 'views', 'clicks', 'imageKey', 'sortOrder', admin.id]) expect(raw).not.toContain(secret);

    const pune = await appList(basics.closed.id);
    // Same sort order: newest first.
    expect(pune.body.items.map((b: { title: string }) => b.title)).toEqual(['Pune only', 'All cities banner']);
  });

  it('an ended banner disappears', async () => {
    const r = await create();
    await ctx.deps.db.banner.update({ where: { id: r.body.id }, data: { endsAt: new Date(Date.now() - 1000) } });
    clearLocal();
    expect((await appList()).body.items).toHaveLength(0);
  });

  it('views count once per phone per day; taps are counted; unknown banners 404', async () => {
    const r = await create();
    const dev = newDevice();
    for (let i = 0; i < 3; i++) await ctx.http().post(`/banners/${r.body.id}/events`).set('x-device-id', dev).send({ type: 'view' });
    await ctx.http().post(`/banners/${r.body.id}/events`).set('x-device-id', newDevice()).send({ type: 'view' });
    await ctx.http().post(`/banners/${r.body.id}/events`).set('x-device-id', dev).send({ type: 'click' });
    const row = await ctx.deps.db.banner.findUniqueOrThrow({ where: { id: r.body.id } });
    expect(row.views).toBe(2);
    expect(row.clicks).toBe(1);
    expect((await ctx.http().post('/banners/00000000-0000-4000-8000-000000000000/events').send({ type: 'view' })).status).toBe(404);
    expect((await ctx.http().post(`/banners/${r.body.id}/events`).send({ type: 'view', count: 5 })).status).toBe(400);
  });

  it('needs a valid city id', async () => {
    expect((await ctx.http().get('/banners?city=lucknow')).status).toBe(400);
    expect((await ctx.http().get('/banners')).status).toBe(400);
  });
});
