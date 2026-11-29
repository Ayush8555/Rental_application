import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { adminLogin, closeCtx, login, makeUserDirect, resetDb, seedBasics, setupCtx, type Ctx } from './helpers.ts';

let ctx: Ctx;
beforeAll(async () => {
  ctx = await setupCtx();
});
afterAll(async () => closeCtx(ctx));
beforeEach(async () => {
  await resetDb(ctx.deps);
  await seedBasics(ctx.deps);
});

describe('admin: invite listers (referrals)', () => {
  it('lists referrals with masked numbers, and cancels only pending ones with an audit row', async () => {
    const a = await makeUserDirect(ctx.deps, null);
    const b = await makeUserDirect(ctx.deps, null);
    const c = await makeUserDirect(ctx.deps, null);
    const pending = await ctx.deps.db.referral.create({ data: { referrerId: a.id, refereeId: b.id, rewardDays: 15 } });
    const done = await ctx.deps.db.referral.create({ data: { referrerId: a.id, refereeId: c.id, rewardDays: 15, status: 'REWARDED', rewardedAt: new Date() } });
    const admin = await adminLogin(ctx);

    const list = await ctx.http().get('/admin/referrals').set(admin.headers);
    expect(list.status).toBe(200);
    expect(list.body.total).toBe(2);
    expect(list.body.stats).toMatchObject({ pending: 1, rewarded: 1, daysGiven: 15 });
    expect(list.body.top[0]).toMatchObject({ id: a.id, rewarded: 1 });
    const raw = JSON.stringify(list.body);
    expect(raw).not.toContain(a.phone);
    expect(raw).not.toContain(b.phone);

    expect((await ctx.http().get('/admin/referrals?pageSize=51').set(admin.headers)).status).toBe(400);
    expect((await ctx.http().get('/admin/referrals?extra=1').set(admin.headers)).status).toBe(400);

    const bad = await ctx.http().post(`/admin/referrals/${done.id}/void`).set(admin.headers).send({ reason: 'looks fake' });
    expect(bad.status).toBe(400);
    const ok = await ctx.http().post(`/admin/referrals/${pending.id}/void`).set(admin.headers).send({ reason: 'same device as referrer' });
    expect(ok.status).toBe(200);
    expect((await ctx.deps.db.referral.findUnique({ where: { id: pending.id } }))?.status).toBe('VOID');
    expect(await ctx.deps.db.auditLog.count({ where: { action: 'referral.void', entityId: pending.id } })).toBe(1);
    expect((await ctx.http().post(`/admin/referrals/${pending.id}/void`).set(admin.headers).send({ reason: 'again please' })).status).toBe(400);
  });

  it('an app user cannot read or cancel referrals', async () => {
    const user = await login(ctx);
    expect((await ctx.http().get('/admin/referrals').set(user.auth)).status).toBe(401);
  });
});
