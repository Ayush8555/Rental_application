import argon2 from 'argon2';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { passwordLockId } from '../src/modules/auth-password.ts';
import { APP_CHECK, TEST_PASSWORD, adminLogin, closeCtx, login, newDevice, newPhone, resetDb, seedBasics, setupCtx, type Ctx } from './helpers.ts';

// Phone + password sign-in: number check, sign-up with OTP proof, sign-in,
// lockout, forgot password, change password. Every attack we could think of.

let ctx: Ctx;
beforeAll(async () => {
  // Many auth calls from one test IP; the per-IP minute limit has its own test in auth.test.ts.
  // These tests are about the per-number lock, so the per-IP failure limits
  // (F-06, tested in pentest-fixes.test.ts) are raised out of the way.
  ctx = await setupCtx({ RATE_LIMIT_AUTH_IP_PER_MIN: '10000', LOGIN_FAILS_PER_IP_PHONE: '10000', LOGIN_FAILS_PER_IP_PER_HOUR: '10000' });
});
afterAll(async () => closeCtx(ctx));
beforeEach(async () => {
  await resetDb(ctx.deps);
  await seedBasics(ctx.deps);
});

const post = (path: string, body: object, device = newDevice()) => ctx.http().post(path).set(APP_CHECK).set('x-device-id', device).send(body);
const ten = () => newPhone().slice(-10);
const proofFor = (phone10: string) => `dev:+91${phone10}`;
const signup = (phone: string, password = TEST_PASSWORD, extra: object = {}) =>
  post('/auth/signup', { phone, phoneToken: proofFor(phone), name: 'Arjun Singh', password, consentVersion: '2026-12', ...extra });
const signin = (phone: string, password = TEST_PASSWORD, device = newDevice()) => post('/auth/login', { phone, password }, device);

// A real single-use proof from our own OTP route.
async function otpProof(phone: string) {
  const cool = await ctx.deps.redis.keys('otp-cd:*');
  if (cool.length) await ctx.deps.redis.del(...cool);
  expect((await post('/auth/otp/send', { phone })).status).toBe(200);
  const r = await post('/auth/otp/verify', { phone, code: '123456' });
  expect(r.status).toBe(200);
  return r.body.phoneToken as string;
}

const bearer = (token: string) => ({ authorization: `Bearer ${token}`, ...APP_CHECK, 'x-device-id': newDevice() });

describe('number check', () => {
  it('says signup / password / set-password and nothing else', async () => {
    const fresh = ten();
    expect((await post('/auth/phone', { phone: fresh })).body).toEqual({ next: 'signup' });

    const s = await login(ctx);
    const r = await post('/auth/phone', { phone: s.phone.slice(-10) });
    expect(r.body).toEqual({ next: 'password' });

    // An account from before passwords existed.
    const old = ten();
    await ctx.deps.db.user.create({ data: { phone: `+91${old}`, referralCode: 'OLDACC01', name: 'Old' } });
    expect((await post('/auth/phone', { phone: old })).body).toEqual({ next: 'set-password' });

    // A blocked account looks like any other account here.
    await ctx.deps.db.user.update({ where: { id: s.userId }, data: { status: 'BLOCKED' } });
    expect((await post('/auth/phone', { phone: s.phone.slice(-10) })).body).toEqual({ next: 'password' });
  });

  it('checks input, needs App Check and is limited per device', async () => {
    expect((await post('/auth/phone', { phone: '12345' })).status).toBe(400);
    expect((await post('/auth/phone', { phone: '9812345678', extra: 1 })).status).toBe(400);
    const device = newDevice();
    const codes: number[] = [];
    // The per-minute auth limit is 5 per device, so space the calls over "minutes" by clearing it.
    for (let i = 0; i < 22; i++) {
      await ctx.deps.redis.del(`rl:auth-dev:${device}`);
      codes.push((await post('/auth/phone', { phone: ten() }, device)).status);
    }
    expect(codes.slice(0, 20).every((c) => c === 200)).toBe(true);
    expect(codes.slice(20)).toEqual([429, 429]);
  });
});

describe('sign-up', () => {
  it('makes the account with an argon2id hash, records consent, never returns the hash', async () => {
    const phone = ten();
    const r = await signup(phone, 'मेरा#पासवर्ड1');
    expect(r.status).toBe(200);
    expect(r.body.user.name).toBe('Arjun Singh');
    const body = JSON.stringify(r.body);
    expect(body).not.toContain('argon2');
    expect(body).not.toContain('password');
    const u = await ctx.deps.db.user.findUniqueOrThrow({ where: { phone: `+91${phone}` } });
    expect(u.passwordHash).toMatch(/^\$argon2id\$/);
    expect(u.passwordHash).not.toContain('पासवर्ड');
    expect(u.passwordChangedAt).not.toBeNull();
    expect(await ctx.deps.db.consentLog.count({ where: { userId: u.id } })).toBe(1);
    const me = await ctx.http().get('/me').set(bearer(r.body.accessToken));
    expect(JSON.stringify(me.body)).not.toMatch(/argon|passwordHash/);
    // The Hindi password works for sign-in.
    expect((await signin(phone, 'मेरा#पासवर्ड1')).status).toBe(200);
  });

  it.each([
    ['short', 'ab#1', 'at least 8'],
    ['no special character', 'onlyletters123', 'special character'],
    ['too long', `${'a'.repeat(70)}#`, 'at most 64'],
    ['common', 'Password@123', 'too common'],
    ['own number', '', 'mobile number'],
    ['same letter', '########', 'too simple'],
  ])('refuses a weak password (%s) before the OTP proof is used', async (_label, pw, msg) => {
    const phone = ten();
    const password = pw || `${phone}#`;
    const r = await post('/auth/signup', { phone, phoneToken: await otpProof(phone), name: 'Arjun Singh', password, consentVersion: '2026-12' });
    expect(r.status).toBe(400);
    expect(r.body.error.code).toBe('WEAK_PASSWORD');
    expect(r.body.error.message).toContain(msg);
    expect(await ctx.deps.db.user.count({ where: { phone: `+91${phone}` } })).toBe(0);
  });

  it('refuses a password with hidden characters before the OTP proof is used', async () => {
    const phone = ten();
    const r = await post('/auth/signup', { phone, phoneToken: await otpProof(phone), name: 'Arjun Singh', password: 'abc#\u0000defgh', consentVersion: '2026-12' });
    // Control characters are refused for every field before any route logic (F-10).
    expect(r.status).toBe(400);
    expect(r.body.error.code).toBe('VALIDATION');
    expect(r.body.error.message).toContain('hidden');
    expect(await ctx.deps.db.user.count({ where: { phone: `+91${phone}` } })).toBe(0);
  });

  it('a refused password leaves the OTP proof usable for the fixed one', async () => {
    const phone = ten();
    const proof = await otpProof(phone);
    const base = { phone, phoneToken: proof, name: 'Arjun Singh', consentVersion: '2026-12' };
    expect((await post('/auth/signup', { ...base, password: 'nospecial1' })).status).toBe(400);
    expect((await post('/auth/signup', { ...base, password: 'has#special1' })).status).toBe(200);
    // ...and only once.
    const again = await post('/auth/password/reset', { phone, phoneToken: proof, password: 'other#pass99' });
    expect(again.status).toBe(401);
  });

  it('special characters are enough: no capital letter or digit is needed', async () => {
    expect((await signup(ten(), 'chai pe charcha!')).status).toBe(200);
    expect((await signup(ten(), 'lowercase@only')).status).toBe(200);
  });

  it('the OTP must be for the same number; another number’s OTP makes nothing', async () => {
    const mine = ten();
    const other = ten();
    const proof = await otpProof(other);
    const r = await post('/auth/signup', { phone: mine, phoneToken: proof, name: 'Arjun Singh', password: TEST_PASSWORD, consentVersion: '2026-12' });
    expect(r.status).toBe(401);
    expect(r.body.error.code).toBe('PHONE_MISMATCH');
    expect(await ctx.deps.db.user.count()).toBe(0);
  });

  it('a registered number cannot sign up again or be taken over', async () => {
    const s = await login(ctx);
    const phone = s.phone.slice(-10);
    const proof = await otpProof(phone);
    const r = await post('/auth/signup', { phone, phoneToken: proof, name: 'Thief', password: 'taken#over1', consentVersion: '2026-12' });
    expect(r.status).toBe(409);
    expect(r.body.error.code).toBe('ACCOUNT_EXISTS');
    const u = await ctx.deps.db.user.findUniqueOrThrow({ where: { id: s.userId } });
    expect(u.name).toBe('Test User');
    expect((await signin(phone, 'taken#over1')).status).toBe(401);
    expect((await signin(phone)).status).toBe(200);
  });

  it('two sign-ups for one number at the same time make one account', async () => {
    const phone = ten();
    const [a, b] = await Promise.all([signup(phone, 'first#pass11'), signup(phone, 'second#pass22')]);
    expect([a.status, b.status].sort()).toEqual([200, 409]);
    expect(await ctx.deps.db.user.count({ where: { phone: `+91${phone}` } })).toBe(1);
  });

  it('needs the current Terms version, a real open city, a clean name and no extra fields', async () => {
    const phone = ten();
    expect((await signup(phone, TEST_PASSWORD, { consentVersion: '2020-01' })).body.error.code).toBe('OLD_VERSION');
    expect((await signup(phone, TEST_PASSWORD, { cityId: '00000000-0000-4000-8000-000000000000' })).body.error.code).toBe('BAD_CITY');
    expect((await signup(phone, TEST_PASSWORD, { name: '<script>' })).status).toBe(400);
    expect((await signup(phone, TEST_PASSWORD, { status: 'ACTIVE' })).status).toBe(400);
    expect((await signup(phone, TEST_PASSWORD, { passwordHash: 'x' })).status).toBe(400);
    expect(await ctx.deps.db.user.count()).toBe(0);
    const city = await ctx.deps.db.city.findFirstOrThrow({ where: { isOpen: true } });
    const ok = await signup(phone, TEST_PASSWORD, { cityId: city.id });
    expect(ok.status).toBe(200);
    expect(ok.body.needsProfile).toBe(false);
  });
});

describe('sign-in', () => {
  it('right password signs in; wrong password and unknown number give the same answer', async () => {
    const s = await login(ctx);
    const phone = s.phone.slice(-10);
    expect((await signin(phone)).status).toBe(200);
    const wrong = await signin(phone, 'wrong#pass11');
    const unknown = await signin(ten(), 'wrong#pass11');
    expect(wrong.status).toBe(401);
    expect(unknown.status).toBe(401);
    expect(wrong.body).toEqual(unknown.body);
    expect(wrong.body).toEqual({ error: { code: 'BAD_LOGIN', message: 'The mobile number or password is wrong.' } });
  });

  it('an old account with no password cannot be signed into by guessing', async () => {
    const old = ten();
    await ctx.deps.db.user.create({ data: { phone: `+91${old}`, referralCode: 'OLDACC02' } });
    expect((await signin(old, '')).status).toBe(400);
    expect((await signin(old, 'anything#1')).body.error.code).toBe('BAD_LOGIN');
  });

  it('5 wrong passwords lock the account; even the right one is refused while locked', async () => {
    const s = await login(ctx);
    const phone = s.phone.slice(-10);
    const codes: string[] = [];
    for (let i = 0; i < 5; i++) codes.push((await signin(phone, `wrong#pass${i}`)).body.error.code);
    expect(codes).toEqual(['BAD_LOGIN', 'BAD_LOGIN', 'BAD_LOGIN', 'BAD_LOGIN', 'ACCOUNT_LOCKED']);
    const right = await signin(phone);
    expect(right.status).toBe(429);
    expect(right.body.error.code).toBe('ACCOUNT_LOCKED');
    expect(right.body.error.message).toContain('15 minute');
    // Lock runs out: the right password works and the count starts again.
    const lid = passwordLockId(ctx.deps.env.REFRESH_TOKEN_PEPPER, phone);
    await ctx.deps.redis.del(`pwl:${lid}`);
    expect((await signin(phone)).status).toBe(200);
    expect(await ctx.deps.redis.get(`pwf:${lid}`)).toBeNull();
  });

  it('warns when 2 tries are left, and the next lock is longer', async () => {
    const s = await login(ctx);
    const phone = s.phone.slice(-10);
    const third = [];
    for (let i = 0; i < 3; i++) third.push((await signin(phone, `wrong#pass${i}`)).body.error.message);
    expect(third[0]).toBe('The mobile number or password is wrong.');
    expect(third[2]).toContain('2 tries left');
    for (let i = 0; i < 2; i++) await signin(phone, 'wrong#again1');
    // First lock and the 10-minute per-number limit ran out, no correct sign-in in between.
    await ctx.deps.redis.del(`pwl:${passwordLockId(ctx.deps.env.REFRESH_TOKEN_PEPPER, phone)}`, ...(await ctx.deps.redis.keys('rl:pw-phone:*')));
    for (let i = 0; i < 5; i++) await signin(phone, 'wrong#again2');
    expect((await signin(phone)).body.error.message).toContain('1 hour');
  });

  it('many wrong passwords sent at once cannot get past the lock', async () => {
    const s = await login(ctx);
    const phone = s.phone.slice(-10);
    const res = await Promise.all(Array.from({ length: 25 }, (_, i) => signin(phone, `guess#${i}xyz`)));
    const checked = res.filter((r) => r.body.error?.code === 'BAD_LOGIN' || r.body.error?.code === 'ACCOUNT_LOCKED').length;
    // At most 10 tries per number per 10 minutes reach the password check.
    expect(res.filter((r) => r.status === 429).length).toBeGreaterThanOrEqual(15);
    expect(checked).toBeLessThanOrEqual(10);
    expect((await signin(phone)).status).toBe(429);
  });

  it('a blocked account is told only after the right password', async () => {
    const s = await login(ctx);
    await ctx.deps.db.user.update({ where: { id: s.userId }, data: { status: 'BLOCKED' } });
    expect((await signin(s.phone.slice(-10), 'wrong#pass1')).body.error.code).toBe('BAD_LOGIN');
    expect((await signin(s.phone.slice(-10))).body.error.code).toBe('ACCOUNT_BLOCKED');
  });

  it('the same password typed with a different keyboard form still works (NFKC)', async () => {
    const phone = ten();
    expect((await signup(phone, 'pass#word12')).status).toBe(200);
    // Full-width letters and digits normalise to the plain ones.
    expect((await signin(phone, 'ｐａｓｓ＃ｗｏｒｄ１２')).status).toBe(200);
  });
});

describe('forgot password', () => {
  it('OTP + new password: old password dies, every old session is signed out, lock is cleared, user is told', async () => {
    const s = await login(ctx);
    const phone = s.phone.slice(-10);
    const secondDevice = newDevice();
    const second = await signin(phone, TEST_PASSWORD, secondDevice);
    for (let i = 0; i < 5; i++) await signin(phone, `wrong#pass${i}`); // locked now
    expect((await signin(phone)).status).toBe(429);

    const r = await post('/auth/password/reset', { phone, phoneToken: await otpProof(phone), password: 'brand#new99' });
    expect(r.status).toBe(200);
    expect(r.body.accessToken).toBeTruthy();

    expect((await ctx.http().get('/me').set(s.auth)).status).toBe(401);
    expect((await ctx.http().post('/auth/refresh').set('x-device-id', secondDevice).send({ refreshToken: second.body.refreshToken })).status).toBe(401);
    expect((await signin(phone)).body.error.code).toBe('BAD_LOGIN');
    expect((await signin(phone, 'brand#new99')).status).toBe(200);
    const note = await ctx.deps.db.notification.findFirst({ where: { userId: s.userId, type: 'PASSWORD_CHANGED' } });
    expect(note).not.toBeNull();
  });

  it('one person’s OTP cannot reset another person’s password', async () => {
    const victim = await login(ctx);
    const attacker = ten();
    const r = await post('/auth/password/reset', { phone: victim.phone.slice(-10), phoneToken: await otpProof(attacker), password: 'hacked#pass1' });
    expect(r.status).toBe(401);
    expect(r.body.error.code).toBe('PHONE_MISMATCH');
    expect((await signin(victim.phone.slice(-10), 'hacked#pass1')).status).toBe(401);
    expect((await ctx.http().get('/me').set(victim.auth)).status).toBe(200);
  });

  it('a made-up proof is refused', async () => {
    const s = await login(ctx);
    const phone = s.phone.slice(-10);
    for (const phoneToken of ['pp_' + 'a'.repeat(43), 'dev:+911234', 'x'.repeat(20)]) {
      expect((await post('/auth/password/reset', { phone, phoneToken, password: 'hacked#pass1' })).status).toBe(401);
    }
    expect((await signin(phone)).status).toBe(200);
  });

  it('unknown number and weak password are refused before the proof is used; blocked only after it', async () => {
    const nobody = ten();
    const proof = await otpProof(nobody);
    const r = await post('/auth/password/reset', { phone: nobody, phoneToken: proof, password: 'brand#new99' });
    expect(r.body.error.code).toBe('NO_ACCOUNT');
    // still usable to sign up
    expect((await post('/auth/signup', { phone: nobody, phoneToken: proof, name: 'Arjun Singh', password: 'brand#new99', consentVersion: '2026-12' })).status).toBe(200);

    const s = await login(ctx);
    const phone = s.phone.slice(-10);
    const p2 = await otpProof(phone);
    expect((await post('/auth/password/reset', { phone, phoneToken: p2, password: 'weakpassword' })).body.error.code).toBe('WEAK_PASSWORD');
    await ctx.deps.db.user.update({ where: { id: s.userId }, data: { status: 'BLOCKED' } });
    // Without a real proof a stranger cannot tell that the account is blocked.
    expect((await post('/auth/password/reset', { phone, phoneToken: 'pp_' + 'b'.repeat(43), password: 'brand#new99' })).body.error.code).toBe('BAD_ID_TOKEN');
    expect((await post('/auth/password/reset', { phone, phoneToken: p2, password: 'brand#new99' })).body.error.code).toBe('ACCOUNT_BLOCKED');
    // and the password did not change
    const u = await ctx.deps.db.user.findUniqueOrThrow({ where: { id: s.userId } });
    expect(await argon2.verify(u.passwordHash!, 'brand#new99')).toBe(false);
  });

  it('sign-up and reset count toward the hourly number-check limit', async () => {
    const device = newDevice();
    const codes: number[] = [];
    for (let i = 0; i < 22; i++) {
      await ctx.deps.redis.del(`rl:auth-dev:${device}`);
      const path = i % 2 ? '/auth/password/reset' : '/auth/signup';
      const body = i % 2
        ? { phone: ten(), phoneToken: 'pp_' + 'c'.repeat(43), password: 'brand#new99' }
        : { phone: ten(), phoneToken: 'pp_' + 'c'.repeat(43), name: 'Arjun Singh', password: 'brand#new99', consentVersion: '2026-12' };
      codes.push((await post(path, body, device)).status);
    }
    expect(codes.slice(0, 20).every((c) => c !== 429)).toBe(true);
    expect(codes.slice(20)).toEqual([429, 429]);
  });

  it('an old account sets its first password this way', async () => {
    const old = ten();
    const u = await ctx.deps.db.user.create({ data: { phone: `+91${old}`, referralCode: 'OLDACC03', name: 'Old Timer' } });
    const r = await post('/auth/password/reset', { phone: old, phoneToken: await otpProof(old), password: 'first#pass11' });
    expect(r.status).toBe(200);
    expect(r.body.user.id).toBe(u.id);
    expect((await post('/auth/phone', { phone: old })).body.next).toBe('password');
  });
});

describe('change password (signed in)', () => {
  it('needs the current password, keeps this phone signed in and signs out the others', async () => {
    const s = await login(ctx);
    const phone = s.phone.slice(-10);
    const other = await signin(phone);
    const change = (body: object) => ctx.http().post('/me/password').set(s.auth).send(body);

    expect((await change({ currentPassword: 'wrong#pass1', newPassword: 'brand#new99' })).body.error.code).toBe('WRONG_PASSWORD');
    expect((await change({ currentPassword: TEST_PASSWORD, newPassword: TEST_PASSWORD })).body.error.code).toBe('SAME_PASSWORD');
    expect((await change({ currentPassword: TEST_PASSWORD, newPassword: 'nospecial12' })).body.error.code).toBe('WEAK_PASSWORD');
    expect((await change({ currentPassword: TEST_PASSWORD, newPassword: 'brand#new99', userId: 'x' })).status).toBe(400);
    const ok = await change({ currentPassword: TEST_PASSWORD, newPassword: 'brand#new99' });
    expect(ok.status).toBe(200);
    expect(ok.body).toEqual({ ok: true });

    expect((await ctx.http().get('/me').set(s.auth)).status).toBe(200);
    expect((await ctx.http().get('/me').set(bearer(other.body.accessToken))).status).toBe(401);
    expect((await signin(phone)).status).toBe(401);
    expect((await signin(phone, 'brand#new99')).status).toBe(200);
  });

  it('wrong current passwords count toward the lock', async () => {
    const s = await login(ctx);
    for (let i = 0; i < 4; i++) await ctx.http().post('/me/password').set(s.auth).send({ currentPassword: `wrong#${i}abc`, newPassword: 'brand#new99' });
    const fifth = await ctx.http().post('/me/password').set(s.auth).send({ currentPassword: 'wrong#5abc', newPassword: 'brand#new99' });
    expect(fifth.body.error.code).toBe('ACCOUNT_LOCKED');
    expect((await signin(s.phone.slice(-10))).status).toBe(429);
  });

  it('user A changing a password never touches user B, and it needs sign-in', async () => {
    const a = await login(ctx);
    const b = await login(ctx);
    const before = (await ctx.deps.db.user.findUniqueOrThrow({ where: { id: b.userId } })).passwordHash;
    expect((await ctx.http().post('/me/password').set(a.auth).send({ currentPassword: TEST_PASSWORD, newPassword: 'only#mine123' })).status).toBe(200);
    expect((await ctx.deps.db.user.findUniqueOrThrow({ where: { id: b.userId } })).passwordHash).toBe(before);
    expect((await ctx.http().get('/me').set(b.auth)).status).toBe(200);
    expect((await ctx.http().post('/me/password').send({ currentPassword: TEST_PASSWORD, newPassword: 'only#mine123' })).status).toBe(401);
  });
});

describe('admin view', () => {
  it('staff see only whether a password is set, never the hash', async () => {
    const s = await login(ctx);
    const admin = await adminLogin(ctx);
    const r = await ctx.http().get(`/admin/users/${s.userId}`).set(admin.headers);
    expect(r.status).toBe(200);
    expect(r.body.password.set).toBe(true);
    expect(r.body.password.changedAt).toBeTruthy();
    expect(JSON.stringify(r.body)).not.toMatch(/argon2|passwordHash/);
    const list = await ctx.http().get('/admin/users').set(admin.headers);
    expect(JSON.stringify(list.body)).not.toMatch(/argon2|passwordHash/);
  });
});

describe('stored hashes', () => {
  it('use argon2id with at least the OWASP minimum cost', async () => {
    const s = await login(ctx);
    const hash = (await ctx.deps.db.user.findUniqueOrThrow({ where: { id: s.userId } })).passwordHash!;
    expect(hash).toMatch(/^\$argon2id\$v=19\$m=(\d+),t=(\d+),p=1\$/);
    const [, m, t] = /m=(\d+),t=(\d+)/.exec(hash)!;
    expect(Number(m)).toBeGreaterThanOrEqual(19_456);
    expect(Number(t)).toBeGreaterThanOrEqual(2);
    expect(await argon2.verify(hash, TEST_PASSWORD.normalize('NFKC'))).toBe(true);
  });
});
