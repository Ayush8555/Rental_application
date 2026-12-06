import { randomInt } from 'node:crypto';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { closeCtx, login, resetDb, seedBasics, setupCtx, type Ctx } from './helpers.ts';

// The request cap counts signed-in people per account, not per address, so
// many phones behind one mobile carrier IP (CGNAT) do not block each other.

let ctx: Ctx;
beforeAll(async () => {
  ctx = await setupCtx({ TRUST_PROXY: '1', RATE_LIMIT_GLOBAL_PER_MIN: '8', RATE_LIMIT_USER_PER_MIN: '12', RATE_LIMIT_AUTH_IP_PER_MIN: '10000' });
});
afterAll(async () => closeCtx(ctx));
beforeEach(async () => {
  await resetDb(ctx.deps);
  await seedBasics(ctx.deps);
});

describe('request cap per account, not per shared IP', () => {
  it('two signed-in people on one IP each get their own allowance; signed-out use is capped per IP', async () => {
    // A fresh documentation address for this run, so other test files do not share its count.
    const ip = `198.18.${randomInt(0, 255)}.${randomInt(1, 254)}`;
    const a = await login(ctx);
    const b = await login(ctx);
    const get = (auth?: Record<string, string>) => {
      const r = ctx.http().get(auth ? '/me' : '/cities').set('x-forwarded-for', ip);
      return (auth ? r.set(auth) : r).then((x) => x.status);
    };

    // 10 each, more than the per-IP cap of 8 put together, all answered.
    for (let i = 0; i < 10; i++) {
      expect(await get(a.auth)).toBe(200);
      expect(await get(b.auth)).toBe(200);
    }
    // A reaches the per-account cap of 12; B is not affected.
    expect([await get(a.auth), await get(a.auth), await get(a.auth)]).toEqual([200, 200, 429]);
    expect(await get(b.auth)).toBe(200);

    // Signed-out requests from that IP are still capped at 8.
    const anon: number[] = [];
    for (let i = 0; i < 9; i++) anon.push(await get());
    expect(anon.slice(0, 8)).toEqual([200, 200, 200, 200, 200, 200, 200, 200]);
    expect(anon[8]).toBe(429);
  });

  it('a bad token does not escape the per-IP cap', async () => {
    const ip = `198.18.${randomInt(0, 255)}.${randomInt(1, 254)}`;
    const codes: number[] = [];
    for (let i = 0; i < 9; i++) codes.push((await ctx.http().get('/cities').set('x-forwarded-for', ip).set('authorization', `Bearer junk-${i}`)).status);
    expect(codes.slice(0, 8).every((c) => c === 200)).toBe(true);
    expect(codes[8]).toBe(429);
  });

  it('the flood guard stops one IP even when every request is signed in', async () => {
    const flood = await setupCtx({ TRUST_PROXY: '1', RATE_LIMIT_IP_FLOOD_PER_MIN: '5', RATE_LIMIT_AUTH_IP_PER_MIN: '10000' });
    try {
      const a = await login(flood);
      const ip = `198.18.${randomInt(0, 255)}.${randomInt(1, 254)}`;
      const codes: number[] = [];
      for (let i = 0; i < 6; i++) codes.push((await flood.http().get('/me').set('x-forwarded-for', ip).set(a.auth)).status);
      expect(codes).toEqual([200, 200, 200, 200, 200, 429]);
      expect((await flood.http().get('/health').set('x-forwarded-for', ip)).status).toBe(200);
    } finally {
      await closeCtx(flood);
    }
  });
});
