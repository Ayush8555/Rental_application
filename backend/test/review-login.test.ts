import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { isWeakCode, loadEnv } from '../src/config/env.ts';
import { APP_CHECK, closeCtx, newDevice, resetDb, seedBasics, setupCtx, type Ctx } from './helpers.ts';

// Google Play reviewers cannot get an SMS, so one test number may use a fixed code from env.
const REVIEW_PHONE = '9123456780';
const REVIEW_CODE = '582913';

let ctx: Ctx;
beforeAll(async () => {
  ctx = await setupCtx({ REVIEW_LOGIN_PHONE: REVIEW_PHONE, REVIEW_LOGIN_CODE: REVIEW_CODE });
});
afterAll(async () => closeCtx(ctx));
beforeEach(async () => {
  await resetDb(ctx.deps);
  await seedBasics(ctx.deps);
});

const post = (path: string, body: object, device = newDevice()) => ctx.http().post(path).set(APP_CHECK).set('x-device-id', device).send(body);

describe('Play review login', () => {
  it('the review number gets the fixed code, no SMS is sent, and the code is never returned', async () => {
    const send = vi.spyOn(ctx.deps.sms!, 'send');
    const sent = await post('/auth/otp/send', { phone: REVIEW_PHONE });
    expect(sent.status).toBe(200);
    expect(JSON.stringify(sent.body)).not.toContain(REVIEW_CODE);
    expect(send).not.toHaveBeenCalled();
    // The dev code does not work for the review number.
    expect((await post('/auth/otp/verify', { phone: REVIEW_PHONE, code: '123456' })).body.error.code).toBe('WRONG_CODE');
    const ok = await post('/auth/otp/verify', { phone: REVIEW_PHONE, code: REVIEW_CODE });
    expect(ok.status).toBe(200);
    expect(ok.body.phoneToken).toMatch(/^pp_/);
    // Single use, like every code.
    expect((await post('/auth/otp/verify', { phone: REVIEW_PHONE, code: REVIEW_CODE })).body.error.code).toBe('CODE_EXPIRED');
    send.mockRestore();
  });

  it('the review code works only for the review number, and wrong tries still lock it', async () => {
    const other = '9876501234';
    await post('/auth/otp/send', { phone: other });
    expect((await post('/auth/otp/verify', { phone: other, code: REVIEW_CODE })).body.error.code).toBe('WRONG_CODE');
    await post('/auth/otp/send', { phone: REVIEW_PHONE });
    let last = '';
    for (let i = 0; i < 5; i++) last = (await post('/auth/otp/verify', { phone: REVIEW_PHONE, code: '000001' })).body.error.code;
    expect(last).toBe('TOO_MANY_TRIES');
    expect((await post('/auth/otp/verify', { phone: REVIEW_PHONE, code: REVIEW_CODE })).body.error.code).toBe('CODE_EXPIRED');
  });

  it('env: both values together, and no easy codes', () => {
    const base = { ...process.env };
    expect(() => loadEnv({ ...base, REVIEW_LOGIN_PHONE: REVIEW_PHONE, REVIEW_LOGIN_CODE: '' })).toThrow();
    expect(() => loadEnv({ ...base, REVIEW_LOGIN_PHONE: REVIEW_PHONE, REVIEW_LOGIN_CODE: '123456' })).toThrow();
    expect(() => loadEnv({ ...base, REVIEW_LOGIN_PHONE: REVIEW_PHONE, REVIEW_LOGIN_CODE: REVIEW_CODE })).not.toThrow();
    expect(() => loadEnv({ ...base, REVIEW_LOGIN_PHONE: '', REVIEW_LOGIN_CODE: '' })).not.toThrow();
    expect(['111111', '123456', '987654', '000000'].every(isWeakCode)).toBe(true);
    expect(isWeakCode(REVIEW_CODE)).toBe(false);
  });
});
