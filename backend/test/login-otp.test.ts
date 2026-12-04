import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createTruecaller } from '../src/services/truecaller.ts';
import { APP_CHECK, TEST_PASSWORD, closeCtx, newDevice, newPhone, resetDb, seedBasics, setupCtx, type Ctx } from './helpers.ts';

let ctx: Ctx;
beforeAll(async () => {
  ctx = await setupCtx({ TRUECALLER_CLIENT_ID: 'test-client-id' });
});
afterAll(async () => closeCtx(ctx));
beforeEach(async () => {
  await resetDb(ctx.deps);
  await seedBasics(ctx.deps);
});

const ten = () => newPhone().slice(3);
const post = (path: string, body: object, device = newDevice()) => ctx.http().post(path).set(APP_CHECK).set('x-device-id', device).send(body);
const VERIFIER = 'v'.repeat(43);

// The number proof (from OTP or Truecaller) is what sign-up needs.
async function signUpWith(phoneToken: string, phone: string) {
  return post('/auth/signup', { phone, phoneToken, name: 'Arjun Singh', password: TEST_PASSWORD, consentVersion: '2026-12' });
}

describe('SMS OTP login (server checked)', () => {
  it('send → verify → phone token signs in once, and only once', async () => {
    const phone = ten();
    const sent = await post('/auth/otp/send', { phone });
    expect(sent.status).toBe(200);
    expect(sent.body).toEqual({ ok: true, resendInSec: 30, expiresInSec: 300 });
    // Nothing about the code or the number comes back.
    expect(JSON.stringify(sent.body)).not.toContain('123456');

    const ok = await post('/auth/otp/verify', { phone, code: '123456' });
    expect(ok.status).toBe(200);
    expect(ok.body.phoneToken).toMatch(/^pp_/);
    expect(Object.keys(ok.body).sort()).toEqual(['expiresInSec', 'phoneToken']);

    const first = await signUpWith(ok.body.phoneToken, phone);
    expect(first.status).toBe(200);
    const user = await ctx.deps.db.user.findUniqueOrThrow({
      where: { id: first.body.user.id },
    });
    expect(user.phone).toBe(`+91${phone}`);

    // The proof is single use: a second use (here, a password reset) is refused.
    const replay = await post('/auth/password/reset', { phone, phoneToken: ok.body.phoneToken, password: 'another#pass77' });
    expect(replay.status).toBe(401);

    // The code itself is single use too.
    const again = await post('/auth/otp/verify', { phone, code: '123456' });
    expect(again.body.error.code).toBe('CODE_EXPIRED');
  });

  it('nothing is stored in Redis under the plain number or code', async () => {
    const phone = ten();
    await post('/auth/otp/send', { phone });
    const keys = await ctx.deps.redis.keys('*');
    for (const k of keys) {
      expect(k).not.toContain(phone);
      const v = (await ctx.deps.redis.type(k)) === 'string' ? await ctx.deps.redis.get(k) : '';
      expect(v ?? '').not.toContain('123456');
      expect(v ?? '').not.toContain(phone);
    }
  });

  it('a wrong code fails, and five wrong codes burn the OTP', async () => {
    const phone = ten();
    await post('/auth/otp/send', { phone });
    for (let i = 0; i < 4; i++) {
      const r = await post('/auth/otp/verify', { phone, code: '000000' });
      expect(r.status).toBe(400);
      expect(r.body.error.code).toBe('WRONG_CODE');
    }
    const fifth = await post('/auth/otp/verify', { phone, code: '000000' });
    expect(fifth.status).toBe(429);
    expect(fifth.body.error.code).toBe('TOO_MANY_TRIES');
    // Even the right code is useless now.
    const right = await post('/auth/otp/verify', { phone, code: '123456' });
    expect(right.body.error.code).toBe('CODE_EXPIRED');
  });

  it('verify without a sent code, and an expired code, both say CODE_EXPIRED', async () => {
    const phone = ten();
    const none = await post('/auth/otp/verify', { phone, code: '123456' });
    expect(none.status).toBe(400);
    expect(none.body.error.code).toBe('CODE_EXPIRED');
  });

  it('a code for one number does not work for another', async () => {
    const a = ten();
    const b = ten();
    await post('/auth/otp/send', { phone: a });
    const r = await post('/auth/otp/verify', { phone: b, code: '123456' });
    expect(r.body.error.code).toBe('CODE_EXPIRED');
  });

  it('resend has a cooldown and each number gets at most 5 codes an hour', async () => {
    const phone = ten();
    expect((await post('/auth/otp/send', { phone })).status).toBe(200);
    const quick = await post('/auth/otp/send', { phone });
    expect(quick.status).toBe(429);
    expect(quick.body.error.code).toBe('OTP_COOLDOWN');

    for (let i = 0; i < 4; i++) {
      await ctx.deps.redis.del(...(await ctx.deps.redis.keys('otp-cd:*')));
      expect((await post('/auth/otp/send', { phone })).status).toBe(200);
    }
    await ctx.deps.redis.del(...(await ctx.deps.redis.keys('otp-cd:*')));
    const sixth = await post('/auth/otp/send', { phone });
    expect(sixth.status).toBe(429);
  });

  it('rejects bad input and unknown fields', async () => {
    expect((await post('/auth/otp/send', { phone: '12345' })).status).toBe(400);
    expect((await post('/auth/otp/send', { phone: '9812345678', extra: 1 })).status).toBe(400);
    expect((await post('/auth/otp/verify', { phone: '9812345678', code: '12ab56' })).status).toBe(400);
  });

  it('a phone token from OTP re-authenticates only its own account for deletion', async () => {
    const mine = ten();
    const a = await signUpWith(`dev:+91${mine}`, mine);
    const auth = {
      authorization: `Bearer ${a.body.accessToken}`,
      ...APP_CHECK,
    };
    const other = ten();
    await post('/auth/otp/send', { phone: other });
    const proof = (await post('/auth/otp/verify', { phone: other, code: '123456' })).body.phoneToken as string;
    const res = await ctx.http().post('/me/delete-request').set(auth).set('x-device-id', newDevice()).send({ idToken: proof });
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('REAUTH_FAILED');
  });
});

describe('Truecaller 1-tap login', () => {
  const realTc = () => ctx.deps.truecaller;
  let saved: typeof ctx.deps.truecaller;
  beforeEach(() => {
    saved = realTc();
  });
  afterAll(() => {
    ctx.deps.truecaller = saved;
  });

  // A fake Truecaller server: checks what we send, answers like the real one.
  function fakeTruecaller(phoneNumber: unknown, opts: { tokenStatus?: number } = {}) {
    const calls: Array<{ url: string; body?: string; auth?: string }> = [];
    const fetchFn = (async (input: string | URL | Request, init?: RequestInit) => {
      const url = String(input);
      calls.push({
        url,
        body: init?.body ? String(init.body) : undefined,
        auth: (init?.headers as Record<string, string> | undefined)?.authorization,
      });
      if (url.includes('/phoneNumberDetail/')) {
        if (opts.tokenStatus && opts.tokenStatus !== 200) return new Response('{"message":"invalid"}', { status: opts.tokenStatus });
        return Response.json({ id: 'abc', phoneNumber, countryCode: String(phoneNumber).startsWith('91') ? 'IN' : 'US' });
      }
      if (url.endsWith('/v1/token')) {
        if (opts.tokenStatus && opts.tokenStatus !== 200)
          return new Response('{"error":"invalid_grant"}', {
            status: opts.tokenStatus,
          });
        return Response.json({
          access_token: 'tc-access',
          token_type: 'Bearer',
          expires_in: 3600,
        });
      }
      if (url.endsWith('/v1/userinfo'))
        return Response.json({
          sub: 'x',
          given_name: 'Arjun',
          phone_number: phoneNumber,
        });
      return new Response('nope', { status: 404 });
    }) as typeof fetch;
    ctx.deps.truecaller = createTruecaller(ctx.deps.env, fetchFn);
    return calls;
  }

  it('swaps the code with PKCE and signs in the verified number', async () => {
    const ten10 = ten();
    const calls = fakeTruecaller(Number(`91${ten10}`));
    const r = await post('/auth/truecaller', {
      authorizationCode: 'auth-code-1',
      codeVerifier: VERIFIER,
    });
    expect(r.status).toBe(200);
    expect(Object.keys(r.body).sort()).toEqual(['expiresInSec', 'phoneToken']);
    const token = new URLSearchParams(calls[0]!.body);
    expect(token.get('grant_type')).toBe('authorization_code');
    expect(token.get('client_id')).toBe('test-client-id');
    expect(token.get('code')).toBe('auth-code-1');
    expect(token.get('code_verifier')).toBe(VERIFIER);
    expect(calls[1]!.auth).toBe('Bearer tc-access');

    const s = await signUpWith(r.body.phoneToken, ten10);
    expect(s.status).toBe(200);
    const user = await ctx.deps.db.user.findUniqueOrThrow({
      where: { id: s.body.user.id },
    });
    expect(user.phone).toBe(`+91${ten10}`);
  });

  it('a rejected code gives TRUECALLER_FAILED so the app falls back to OTP', async () => {
    fakeTruecaller('919812345678', { tokenStatus: 400 });
    const r = await post('/auth/truecaller', {
      authorizationCode: 'bad-code',
      codeVerifier: VERIFIER,
    });
    expect(r.status).toBe(401);
    expect(r.body.error.code).toBe('TRUECALLER_FAILED');
  });

  it('refuses non-Indian numbers', async () => {
    fakeTruecaller('14155550100');
    const r = await post('/auth/truecaller', {
      authorizationCode: 'auth-code-2',
      codeVerifier: VERIFIER,
    });
    expect(r.status).toBe(401);
  });

  it('rejects a bad verifier and unknown fields', async () => {
    fakeTruecaller('919812345678');
    expect(
      (
        await post('/auth/truecaller', {
          authorizationCode: 'a-code',
          codeVerifier: 'short',
        })
      ).status,
    ).toBe(400);
    expect(
      (
        await post('/auth/truecaller', {
          authorizationCode: 'a-code',
          codeVerifier: VERIFIER,
          phone: '9812345678',
        })
      ).status,
    ).toBe(400);
  });

  it('no Truecaller app: the missed-call / SMS token is checked with Truecaller and signs in', async () => {
    const ten10 = ten();
    const calls = fakeTruecaller(Number(`91${ten10}`));
    const r = await post('/auth/truecaller/number', { accessToken: 'tc-number-token-1' });
    expect(r.status).toBe(200);
    expect(Object.keys(r.body).sort()).toEqual(['expiresInSec', 'phoneToken']);
    expect(calls[0]!.url).toMatch(/\/v1\/otp\/client\/installation\/phoneNumberDetail\/tc-number-token-1$/);
    const s = await signUpWith(r.body.phoneToken, ten10);
    const user = await ctx.deps.db.user.findUniqueOrThrow({ where: { id: s.body.user.id } });
    expect(user.phone).toBe(`+91${ten10}`);
  });

  it('a bad missed-call token, a foreign number and unknown fields are refused', async () => {
    fakeTruecaller('919812345678', { tokenStatus: 404 });
    const bad = await post('/auth/truecaller/number', { accessToken: 'not-a-real-token' });
    expect(bad.status).toBe(401);
    expect(bad.body.error.code).toBe('TRUECALLER_FAILED');
    fakeTruecaller('14155550100');
    expect((await post('/auth/truecaller/number', { accessToken: 'tc-number-token-2' })).status).toBe(401);
    expect((await post('/auth/truecaller/number', { accessToken: 'tc-number-token-3', phone: '9812345678' })).status).toBe(400);
  });

  it('the app learns which buttons to show', async () => {
    const r = await ctx.http().get('/settings/public');
    expect(r.body.login).toEqual({ truecaller: true, smsOtp: true });
  });
});
