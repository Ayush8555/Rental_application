import { z } from 'zod';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import type { Deps } from '../deps.ts';
import { currentUser, requireDevice, requireUser } from '../plugins/auth.ts';
import { enforceLimit } from '../plugins/limits.ts';
import { hmac, sha256 } from '../lib/crypto.ts';
import { badRequest, conflict, forbidden, notFound, tooMany, unauthorized } from '../lib/errors.ts';
import { isIndianMobile } from '../lib/phone.ts';
import { parse } from '../lib/validate.ts';
import { nameRule } from '../lib/phone-guard.ts';
import {
  burnPasswordTime,
  checkUserPassword,
  clearWrongPasswords,
  hashUserPassword,
  lockedForSec,
  lockMessage,
  PASSWORD_MAX,
  recordWrongPassword,
  userPasswordProblem,
} from '../lib/user-password.ts';
import { Prisma, type Db, type User } from '../services/db.ts';
import { hit } from '../services/redis.ts';
import { getSetting } from '../services/settings.ts';
import { track } from '../services/activity.ts';
import { serializeMe } from './serializers.ts';
import { consentRequired, issueSession, revokeAllSessions } from './auth.ts';

// Phone + password sign-in.
//   1. POST /auth/phone      -> is this number new, does it have a password?
//   2a. POST /auth/login     -> number + password
//   2b. POST /auth/signup    -> details + password, with a proof that the number is theirs (OTP)
//   2c. POST /auth/password/reset -> forgot password: OTP proof + new password
//   3. POST /me/password     -> change it while signed in (needs the current one)
// The number proof is the same single-use token the OTP and Truecaller routes
// already return (or a Firebase ID token), so no new way in is added.

const mobile = z.string().regex(/^[6-9]\d{9}$/, 'Enter a 10-digit mobile number');
// Only the length is checked here; the real rules run in userPasswordProblem so
// the message can say what to fix. 128 lets an over-long one get a clear message.
const password = z.string().min(1).max(PASSWORD_MAX * 2);
const proof = z.string().min(10).max(4096);

const phoneBody = z.object({ phone: mobile }).strict();
const loginBody = z.object({ phone: mobile, password, consentVersion: z.string().max(20).optional() }).strict();
const signupBody = z
  .object({
    phone: mobile,
    phoneToken: proof,
    name: z.string().trim().min(2).max(40).superRefine(nameRule),
    password,
    cityId: z.uuid().optional(),
    consentVersion: z.string().max(20),
    referralCode: z.string().regex(/^[A-Z0-9]{5,10}$/).optional(),
  })
  .strict();
const resetBody = z.object({ phone: mobile, phoneToken: proof, password }).strict();
const changeBody = z.object({ currentPassword: password, newPassword: password }).strict();

const BAD_LOGIN = 'The mobile number or password is wrong.';
type CreateUser = (db: Db, data: { phone: string; name: string; cityId: string | null; passwordHash: string }) => Promise<User & { city: unknown }>;

function weak(problem: string | null) {
  if (problem) throw badRequest(problem, 'WEAK_PASSWORD');
}

function blockedOrDeleted(user: { status: string }, dueAt?: Date | null) {
  if (user.status === 'BLOCKED') throw forbidden('This account has been blocked. Contact support if you think this is a mistake.', 'ACCOUNT_BLOCKED');
  if (user.status === 'DELETED') {
    throw forbidden(`This account is being deleted${dueAt ? ` (completes by ${dueAt.toISOString().slice(0, 10)})` : ''}.`, 'ACCOUNT_DELETION_PENDING');
  }
}

/**
 * Key for the wrong-password lock of a 10-digit number. Keyed on the number,
 * not the user id, so a number with no account locks and answers exactly like
 * a real one (no account check by timing or by the lock message).
 */
export const passwordLockId = (pepper: string, phone10: string) => hmac(pepper, `pwlock:${phone10}`);

export function registerPasswordRoutes(app: FastifyInstance, deps: Deps, appCheck: (req: FastifyRequest) => Promise<void>, createUser: CreateUser) {
  // Limiter keys use an HMAC of the number, never the number.
  const phoneKey = (phone: string) => hmac(deps.env.REFRESH_TOKEN_PEPPER, `pw:${phone}`);
  // Wrong-password lock, per number (10 digits), the same for unknown numbers.
  const lockId = (phone10: string) => passwordLockId(deps.env.REFRESH_TOKEN_PEPPER, phone10);
  const FAIL_WINDOW = 15 * 60;
  const failKeys = (req: FastifyRequest, phone10: string) => ({
    device: req.deviceId ? `lf-dev:${hmac(deps.env.REFRESH_TOKEN_PEPPER, req.deviceId)}` : null,
    ipPhone: `lf-ipp:${hmac(deps.env.REFRESH_TOKEN_PEPPER, `${req.ip}|${phone10}`)}`,
    ip: `lf-ip:${hmac(deps.env.REFRESH_TOKEN_PEPPER, req.ip)}`,
  });
  const TOO_MANY_HERE = 'Too many wrong passwords from this phone. Wait 15 minutes, or use "Forgot password" to set a new one with an OTP.';

  // Failed sign-ins from one phone or one network stop before they can lock the
  // account, so a stranger cannot lock someone out; the owner can still use
  // "Forgot password" (OTP), which also clears any lock.
  async function failLimitsHit(req: FastifyRequest, phone10: string) {
    const k = failKeys(req, phone10);
    const [dev, ipPhone, ip] = await deps.redis.mget(k.device ?? 'lf-none', k.ipPhone, k.ip);
    return (
      (!!k.device && Number(dev ?? 0) >= deps.env.LOGIN_FAILS_PER_DEVICE) ||
      Number(ipPhone ?? 0) >= deps.env.LOGIN_FAILS_PER_IP_PHONE ||
      Number(ip ?? 0) >= deps.env.LOGIN_FAILS_PER_IP_PER_HOUR
    );
  }
  // Has this device id ever had a session for this user?
  const NO_USER = '00000000-0000-0000-0000-000000000000';
  async function knownDevice(userId: string | null, deviceId: string | null) {
    if (!deviceId) return false;
    return (await deps.db.session.count({ where: { userId: userId ?? NO_USER, deviceId } })) > 0;
  }

  // Where a failure came from, for "how many different places are guessing".
  const failSource = (req: FastifyRequest) => sha256(req.deviceId ? `d:${req.deviceId}` : `i:${req.ip}`).slice(0, 16);

  async function countFailure(req: FastifyRequest, phone10: string) {
    const k = failKeys(req, phone10);
    if (k.device) await hit(deps.redis, k.device, FAIL_WINDOW);
    await hit(deps.redis, k.ipPhone, FAIL_WINDOW);
    await hit(deps.redis, k.ip, 3600);
  }

  async function authLimits(req: FastifyRequest) {
    await enforceLimit(deps, 'auth-ip', req.ip, deps.env.RATE_LIMIT_AUTH_IP_PER_MIN, 60);
    await enforceLimit(deps, 'auth-dev', req.deviceId, deps.env.RATE_LIMIT_AUTH_DEVICE_PER_MIN, 60);
  }

  // Sign-up and reset also answer "is there an account" before the OTP proof is
  // used (so a typo does not burn the OTP), so they share the hourly number-check
  // limits with /auth/phone. Otherwise they would be a way around them.
  async function numberCheckLimits(req: FastifyRequest) {
    await enforceLimit(deps, 'phone-check-dev', req.deviceId, deps.env.RATE_LIMIT_PHONE_CHECK_DEVICE_PER_HOUR, 3600, 'Too many numbers checked. Try again later.');
    await enforceLimit(deps, 'phone-check-ip', req.ip, deps.env.RATE_LIMIT_PHONE_CHECK_IP_PER_HOUR, 3600, 'Too many numbers checked. Try again later.');
  }

  // The number must be the one the OTP (or Truecaller) proved. The proof is
  // single use, so this is the last check before anything is written.
  async function provedPhone(phoneToken: string, phone10: string) {
    const verified = await deps.phoneAuth.verifyIdToken(phoneToken);
    if (!verified) throw unauthorized('The code has expired. Ask for a new OTP.', 'BAD_ID_TOKEN');
    if (!isIndianMobile(verified.phone)) throw badRequest('Only Indian mobile numbers (+91) can sign in right now', 'PHONE_NOT_ALLOWED');
    if (verified.phone !== `+91${phone10}`) throw unauthorized('The OTP was for a different number', 'PHONE_MISMATCH');
    return verified.phone;
  }

  // Closes the live chat sockets of sign-ins revoked in the last minute.
  async function closeRevokedSockets(userId: string, where: Prisma.SessionWhereInput) {
    const rows = await deps.db.session.findMany({ where: { userId, ...where, revokedAt: { gte: new Date(Date.now() - 60_000) } }, select: { familyId: true }, distinct: ['familyId'] });
    await deps.chatHub.kickFamilies(userId, rows.map((r) => r.familyId));
  }

  async function logConsent(userId: string, version: string | undefined, ip: string) {
    if (!version) return;
    const legal = await getSetting(deps.db, 'legal');
    if (version !== legal.privacyVersion) return;
    const has = await deps.db.consentLog.findFirst({ where: { userId, noticeVersion: version, withdrawnAt: null } });
    if (!has) await deps.db.consentLog.create({ data: { userId, noticeVersion: version, ip } });
  }

  async function signedIn(req: FastifyRequest, userId: string) {
    await deps.db.user.update({ where: { id: userId }, data: { lastSeenAt: new Date() } });
    const tokens = await issueSession(deps, userId, req.deviceId, req.appVersion);
    track(deps, userId, 'LOGIN', { deviceId: req.deviceId });
    const fresh = await deps.db.user.findUniqueOrThrow({ where: { id: userId }, include: { city: true } });
    return {
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
      expiresIn: tokens.expiresIn,
      needsProfile: !fresh.name || !fresh.cityId,
      user: serializeMe(fresh, await consentRequired(deps, fresh.id)),
    };
  }

  // ------------------------------------------------------------ 1. which screen next
  // Says only "password", "signup" or "set-password" (an old account with no
  // password yet). Nothing else about the account. Uses the unique index on
  // phone. Tight limits, because this tells whether a number has an account.
  app.post('/auth/phone', { preHandler: appCheck }, async (req) => {
    await authLimits(req);
    await numberCheckLimits(req);
    const { phone } = parse(phoneBody, req.body);
    const user = await deps.db.user.findUnique({ where: { phone: `+91${phone}` }, select: { passwordHash: true } });
    return { next: !user ? 'signup' : user.passwordHash ? 'password' : 'set-password' };
  });

  // ------------------------------------------------------------ 2a. sign in
  app.post('/auth/login', { preHandler: appCheck }, async (req) => {
    requireDevice(req);
    await authLimits(req);
    const body = parse(loginBody, req.body);
    // Per number, whether or not it has an account, so the limit itself says nothing.
    await enforceLimit(deps, 'pw-phone', phoneKey(body.phone), 10, 600, 'Too many tries for this number. Wait 10 minutes.');

    if (await failLimitsHit(req, body.phone)) throw tooMany(TOO_MANY_HERE, 'TOO_MANY_FAILS');

    // Known and unknown numbers go down the same path: same lock, same hints,
    // same time taken. Nothing here says whether the number has an account.
    const lid = lockId(body.phone);
    const user = await deps.db.user.findUnique({ where: { phone: `+91${body.phone}` }, include: { deletion: true } });
    // A phone that has signed in to this account before is trusted: the account
    // lock does not apply to it and its typos do not count towards the lock, so
    // strangers cannot lock the owner out of their own phone. It still has the
    // per-device failure limit above. Unknown numbers run the same query.
    const trusted = await knownDevice(user?.id ?? null, req.deviceId);
    if (!trusted) {
      const locked = await lockedForSec(deps.redis, lid);
      if (locked) throw tooMany(lockMessage(locked), 'ACCOUNT_LOCKED');
    }
    const ok = user?.passwordHash ? await checkUserPassword(user.passwordHash, body.password) : (await burnPasswordTime(body.password), false);
    if (!user || !ok) {
      await countFailure(req, body.phone);
      if (trusted) throw unauthorized(BAD_LOGIN, 'BAD_LOGIN');
      const r = await recordWrongPassword(deps.redis, lid, failSource(req));
      if (r.lockedSec) throw tooMany(lockMessage(r.lockedSec), 'ACCOUNT_LOCKED');
      const hint = r.triesLeft <= 2 ? ` ${r.triesLeft} ${r.triesLeft === 1 ? 'try' : 'tries'} left before a short lock.` : '';
      throw unauthorized(BAD_LOGIN + hint, 'BAD_LOGIN');
    }
    await clearWrongPasswords(deps.redis, lid);
    // Only someone with the right password learns that the account is blocked.
    blockedOrDeleted(user, user.deletion?.dueAt);
    await logConsent(user.id, body.consentVersion, req.ip);
    return signedIn(req, user.id);
  });

  // ------------------------------------------------------------ 2b. sign up
  app.post('/auth/signup', { preHandler: appCheck }, async (req) => {
    requireDevice(req);
    await authLimits(req);
    await numberCheckLimits(req);
    const body = parse(signupBody, req.body);
    // Everything that can be wrong is checked before the one-time proof is used.
    weak(userPasswordProblem(body.password, body.phone));
    const legal = await getSetting(deps.db, 'legal');
    if (body.consentVersion !== legal.privacyVersion) throw badRequest('Please accept the latest Terms and Privacy Policy', 'OLD_VERSION');
    if (body.cityId) {
      const city = await deps.db.city.findUnique({ where: { id: body.cityId } });
      if (!city) throw badRequest('Choose a city from the list', 'BAD_CITY');
      if (!city.isOpen) throw badRequest('This city is not open yet', 'CITY_NOT_OPEN');
    }
    const existing = await deps.db.user.findUnique({ where: { phone: `+91${body.phone}` }, select: { id: true } });
    if (existing) throw conflict('This number already has an account. Sign in with your password.', 'ACCOUNT_EXISTS');

    const phone = await provedPhone(body.phoneToken, body.phone);
    const passwordHash = await hashUserPassword(body.password);
    let user;
    try {
      user = await createUser(deps.db, { phone, name: body.name, cityId: body.cityId ?? null, passwordHash });
    } catch (err) {
      // Two sign-ups for the same number at once: the second one loses here.
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
        throw conflict('This number already has an account. Sign in with your password.', 'ACCOUNT_EXISTS');
      }
      throw err;
    }
    await deps.db.consentLog.create({ data: { userId: user.id, noticeVersion: body.consentVersion, ip: req.ip } });
    if (body.referralCode) {
      // Best effort here; the real anti-abuse checks run in referral.apply.
      const { applyReferral } = await import('./referral.ts');
      await applyReferral(deps, user.id, body.referralCode, req.deviceId).catch(() => undefined);
    }
    return signedIn(req, user.id);
  });

  // ------------------------------------------------------------ 2c. forgot password
  // Also how an old account (no password yet) sets its first one.
  app.post('/auth/password/reset', { preHandler: appCheck }, async (req) => {
    requireDevice(req);
    await authLimits(req);
    await numberCheckLimits(req);
    const body = parse(resetBody, req.body);
    weak(userPasswordProblem(body.password, body.phone));
    const before = await deps.db.user.findUnique({ where: { phone: `+91${body.phone}` }, include: { deletion: true } });
    if (!before) throw notFound('There is no account with this number. Sign up instead.', 'NO_ACCOUNT');

    await provedPhone(body.phoneToken, body.phone);
    // Only someone who proved the number learns that the account is blocked.
    blockedOrDeleted(before, before.deletion?.dueAt);
    const passwordHash = await hashUserPassword(body.password);
    await deps.db.$transaction(async (tx) => {
      await tx.user.update({ where: { id: before.id }, data: { passwordHash, passwordChangedAt: new Date() } });
      // Anyone signed in with the old password is signed out everywhere.
      await revokeAllSessions(tx, before.id);
    });
    // Their live chat sockets close too.
    await deps.chatHub.kickEverywhere(before.id);
    await clearWrongPasswords(deps.redis, lockId(body.phone));
    deps.notifier.toUser(before.id, 'PASSWORD_CHANGED', {}).catch(() => undefined);
    req.log.info({ userId: before.id }, 'password reset with OTP');
    return signedIn(req, before.id);
  });

  // ------------------------------------------------------------ 3. change while signed in
  app.post('/me/password', { preHandler: requireUser }, async (req) => {
    const me = currentUser(req);
    await enforceLimit(deps, 'pw-change', me.id, 10, 3600, 'Too many tries. Try again in an hour.');
    const body = parse(changeBody, req.body);
    const user = await deps.db.user.findUniqueOrThrow({ where: { id: me.id } });
    if (!user.passwordHash) throw badRequest('Set a password first with "Forgot password".', 'NO_PASSWORD');
    const lid = lockId(user.phone.slice(-10));
    const locked = await lockedForSec(deps.redis, lid);
    if (locked) throw tooMany(lockMessage(locked), 'ACCOUNT_LOCKED');
    if (!(await checkUserPassword(user.passwordHash, body.currentPassword))) {
      const r = await recordWrongPassword(deps.redis, lid, failSource(req));
      if (r.lockedSec) throw tooMany(lockMessage(r.lockedSec), 'ACCOUNT_LOCKED');
      throw badRequest('Your current password is wrong.', 'WRONG_PASSWORD');
    }
    await clearWrongPasswords(deps.redis, lid);
    weak(userPasswordProblem(body.newPassword, user.phone.slice(-10)));
    if (await checkUserPassword(user.passwordHash, body.newPassword)) throw badRequest('Pick a password different from the current one.', 'SAME_PASSWORD');

    const passwordHash = await hashUserPassword(body.newPassword);
    const others = req.sessionFamilyId ? { familyId: { not: req.sessionFamilyId } } : {};
    await deps.db.$transaction(async (tx) => {
      await tx.user.update({ where: { id: user.id }, data: { passwordHash, passwordChangedAt: new Date() } });
      // Every other phone is signed out; this one stays in.
      await tx.session.updateMany({ where: { userId: user.id, revokedAt: null, ...others }, data: { revokedAt: new Date() } });
    });
    // And their chat sockets close (families just revoked, found by revokedAt above).
    await closeRevokedSockets(user.id, others);
    deps.notifier.toUser(user.id, 'PASSWORD_CHANGED', {}).catch(() => undefined);
    return { ok: true };
  });
}

