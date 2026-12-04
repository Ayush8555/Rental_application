import { randomInt, randomUUID } from 'node:crypto';
import { z } from 'zod';
import type { FastifyInstance } from 'fastify';
import type { Deps } from '../deps.ts';
import { ACCESS_TTL_SEC, currentUser, makeAppCheckGuard, requireUser, signAccessToken } from '../plugins/auth.ts';
import { enforceLimit } from '../plugins/limits.ts';
import { hmac, safeEqual } from '../lib/crypto.ts';
import { AppError, badRequest, forbidden, tooMany, unauthorized } from '../lib/errors.ts';
import { newReferralCode, randomToken } from '../lib/ids.ts';
import { isIndianMobile } from '../lib/phone.ts';
import { DAY_MS } from '../lib/time.ts';
import { parse } from '../lib/validate.ts';
import { Prisma, type Db } from '../services/db.ts';
import { hit } from '../services/redis.ts';
import { issuePhoneProof, PHONE_PROOF_TTL_SEC } from '../services/phone-auth.ts';
import { getSetting } from '../services/settings.ts';
import { serializeMe } from './serializers.ts';
import { track } from '../services/activity.ts';

const REFRESH_TTL_MS = 60 * DAY_MS;

const loginBody = z
  .object({
    idToken: z.string().min(10).max(4096),
    consentVersion: z.string().max(20).optional(),
    referralCode: z.string().regex(/^[A-Z0-9]{5,10}$/).optional(),
  })
  .strict();

const mobile = z.string().regex(/^[6-9]\d{9}$/, 'Enter a 10-digit mobile number');
const otpSendBody = z.object({ phone: mobile }).strict();
const otpVerifyBody = z.object({ phone: mobile, code: z.string().regex(/^\d{6}$/) }).strict();
const truecallerBody = z
  .object({
    authorizationCode: z.string().min(4).max(512),
    // RFC 7636: 43-128 unreserved characters.
    codeVerifier: z.string().regex(/^[A-Za-z0-9\-._~]{43,128}$/),
  })
  .strict();

// Token from Truecaller's missed-call / SMS check (people without the app).
const truecallerNumberBody = z.object({ accessToken: z.string().min(8).max(2048) }).strict();

const OTP_TTL_SEC = 300;
const OTP_RESEND_SEC = 30;
const OTP_MAX_TRIES = 5;
const OTP_PER_PHONE_PER_HOUR = 5;

const refreshBody = z.object({ refreshToken: z.string().min(20).max(200) }).strict();

export const hashRefresh = (deps: Deps, token: string) => hmac(deps.env.REFRESH_TOKEN_PEPPER, token);

async function createUser(db: Db, phone: string) {
  // Referral codes are short, so retry on the rare collision.
  for (let i = 0; i < 5; i++) {
    try {
      return await db.user.create({ data: { phone, referralCode: newReferralCode() } });
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
        const existing = await db.user.findUnique({ where: { phone } });
        if (existing) return existing; // two logins raced; fine
        continue;
      }
      throw err;
    }
  }
  throw new Error('could not allocate referral code');
}

export async function issueSession(deps: Deps, userId: string, deviceId: string | null, appVersion: string | null, familyId: string = randomUUID()) {
  const refreshToken = randomToken(32);
  const session = await deps.db.session.create({
    data: {
      userId,
      familyId,
      refreshTokenHash: hashRefresh(deps, refreshToken),
      deviceId,
      appVersion,
      expiresAt: new Date(Date.now() + REFRESH_TTL_MS),
    },
  });
  const accessToken = await signAccessToken(deps, userId, session.id);
  return { accessToken, refreshToken, expiresIn: ACCESS_TTL_SEC, sessionId: session.id };
}

export async function revokeAllSessions(db: Db | Prisma.TransactionClient, userId: string) {
  await db.session.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt: new Date() } });
}

export default async function authRoutes(app: FastifyInstance, deps: Deps) {
  const appCheck = makeAppCheckGuard(deps);

  app.post('/auth/firebase', { preHandler: appCheck }, async (req) => {
    await enforceLimit(deps, 'auth-ip', req.ip, deps.env.RATE_LIMIT_AUTH_IP_PER_MIN, 60);
    await enforceLimit(deps, 'auth-dev', req.deviceId, deps.env.RATE_LIMIT_AUTH_DEVICE_PER_MIN, 60);
    const body = parse(loginBody, req.body);

    const verified = await deps.phoneAuth.verifyIdToken(body.idToken);
    if (!verified) throw unauthorized('We could not verify the code. Please try again.', 'BAD_ID_TOKEN');
    if (!isIndianMobile(verified.phone)) {
      throw badRequest('Only Indian mobile numbers (+91) can sign in right now', 'PHONE_NOT_ALLOWED');
    }

    let user = await deps.db.user.findUnique({ where: { phone: verified.phone }, include: { deletion: true } });
    if (user?.status === 'BLOCKED') throw forbidden('This account has been blocked. Contact support if you think this is a mistake.', 'ACCOUNT_BLOCKED');
    if (user?.status === 'DELETED') {
      const due = user.deletion?.dueAt;
      throw forbidden(
        `This account is being deleted${due ? ` (completes by ${due.toISOString().slice(0, 10)})` : ''}.`,
        'ACCOUNT_DELETION_PENDING',
      );
    }
    const isNew = !user;
    if (!user) user = { ...(await createUser(deps.db, verified.phone)), deletion: null };

    const legal = await getSetting(deps.db, 'legal');
    if (body.consentVersion && body.consentVersion === legal.privacyVersion) {
      const has = await deps.db.consentLog.findFirst({
        where: { userId: user.id, noticeVersion: body.consentVersion, withdrawnAt: null },
      });
      if (!has) await deps.db.consentLog.create({ data: { userId: user.id, noticeVersion: body.consentVersion, ip: req.ip } });
    }

    if (isNew && body.referralCode) {
      // Best effort here; the real anti-abuse checks run in referral.apply.
      const { applyReferral } = await import('./referral.ts');
      await applyReferral(deps, user.id, body.referralCode, req.deviceId).catch(() => undefined);
    }

    await deps.db.user.update({ where: { id: user.id }, data: { lastSeenAt: new Date() } });
    const tokens = await issueSession(deps, user.id, req.deviceId, req.appVersion);
    track(deps, user.id, 'LOGIN', { deviceId: req.deviceId });
    const fresh = await deps.db.user.findUniqueOrThrow({ where: { id: user.id }, include: { city: true } });
    return {
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
      expiresIn: tokens.expiresIn,
      needsProfile: !fresh.name || !fresh.cityId,
      user: serializeMe(fresh, await consentRequired(deps, fresh.id)),
    };
  });

  // ---------------------------------------------------------------- SMS OTP (our own)
  // The code is made and checked here; the SMS provider only delivers it.
  // Redis keys use an HMAC of the number, never the number itself.
  const phoneKey = (e164: string) => hmac(deps.env.REFRESH_TOKEN_PEPPER, `otp:${e164}`);
  const codeHash = (e164: string, code: string) => hmac(deps.env.REFRESH_TOKEN_PEPPER, `otp:${e164}:${code}`);

  app.post('/auth/otp/send', { preHandler: appCheck }, async (req) => {
    await enforceLimit(deps, 'auth-ip', req.ip, deps.env.RATE_LIMIT_AUTH_IP_PER_MIN, 60);
    await enforceLimit(deps, 'auth-dev', req.deviceId, deps.env.RATE_LIMIT_AUTH_DEVICE_PER_MIN, 60);
    const { phone } = parse(otpSendBody, req.body);
    const sms = deps.sms;
    if (!sms) throw badRequest('SMS sign-in is turned off right now', 'OTP_DISABLED');
    const e164 = `+91${phone}`;
    const k = phoneKey(e164);

    const fresh = await deps.redis.set(`otp-cd:${k}`, '1', 'EX', OTP_RESEND_SEC, 'NX');
    if (fresh !== 'OK') throw tooMany('Please wait a few seconds before asking for a new code', 'OTP_COOLDOWN');
    await enforceLimit(deps, 'otp-phone', k, OTP_PER_PHONE_PER_HOUR, 3600, 'Too many codes for this number. Try again in an hour.');

    // The Play review number gets its fixed code and no SMS. Same limits, tries and expiry as everyone else.
    const review = !!deps.env.REVIEW_LOGIN_PHONE && !!deps.env.REVIEW_LOGIN_CODE && safeEqual(phone, deps.env.REVIEW_LOGIN_PHONE);
    const code = review ? deps.env.REVIEW_LOGIN_CODE! : (sms.fixedCode ?? String(randomInt(0, 1_000_000)).padStart(6, '0'));
    await deps.redis.set(`otp:${k}`, codeHash(e164, code), 'EX', OTP_TTL_SEC);
    await deps.redis.del(`otp-n:${k}`);
    if (review) {
      req.log.info({ reviewLogin: true }, 'review login code issued');
      return { ok: true, resendInSec: OTP_RESEND_SEC, expiresInSec: OTP_TTL_SEC };
    }
    if (!(await sms.send(e164, code))) {
      await deps.redis.del(`otp:${k}`, `otp-cd:${k}`);
      throw new AppError(503, 'SMS_FAILED', 'We could not send the SMS. Please try again.');
    }
    return { ok: true, resendInSec: OTP_RESEND_SEC, expiresInSec: OTP_TTL_SEC };
  });

  app.post('/auth/otp/verify', { preHandler: appCheck }, async (req) => {
    await enforceLimit(deps, 'auth-ip', req.ip, deps.env.RATE_LIMIT_AUTH_IP_PER_MIN, 60);
    await enforceLimit(deps, 'auth-dev', req.deviceId, deps.env.RATE_LIMIT_AUTH_DEVICE_PER_MIN, 60);
    const { phone, code } = parse(otpVerifyBody, req.body);
    const e164 = `+91${phone}`;
    const k = phoneKey(e164);

    const stored = await deps.redis.get(`otp:${k}`);
    if (!stored) throw badRequest('This code has expired. Ask for a new one.', 'CODE_EXPIRED');
    if (!safeEqual(stored, codeHash(e164, code))) {
      const tries = await hit(deps.redis, `otp-n:${k}`, OTP_TTL_SEC);
      if (tries >= OTP_MAX_TRIES) {
        await deps.redis.del(`otp:${k}`);
        throw tooMany('Too many wrong codes. Ask for a new one.', 'TOO_MANY_TRIES');
      }
      throw badRequest('That code is not right. Check the SMS and try again.', 'WRONG_CODE');
    }
    // Single use: only the request that deletes the key wins.
    if ((await deps.redis.del(`otp:${k}`)) !== 1) throw badRequest('This code has expired. Ask for a new one.', 'CODE_EXPIRED');
    await deps.redis.del(`otp-n:${k}`);
    return { phoneToken: await issuePhoneProof(deps.redis, e164), expiresInSec: PHONE_PROOF_TTL_SEC };
  });

  // ---------------------------------------------------------------- Truecaller 1-tap
  app.post('/auth/truecaller', { preHandler: appCheck }, async (req) => {
    await enforceLimit(deps, 'auth-ip', req.ip, deps.env.RATE_LIMIT_AUTH_IP_PER_MIN, 60);
    await enforceLimit(deps, 'auth-dev', req.deviceId, deps.env.RATE_LIMIT_AUTH_DEVICE_PER_MIN, 60);
    const body = parse(truecallerBody, req.body);
    if (!deps.truecaller.enabled) throw badRequest('Truecaller sign-in is turned off right now', 'TRUECALLER_DISABLED');
    const phone = await deps.truecaller.verify(body.authorizationCode, body.codeVerifier);
    if (!phone) throw unauthorized('Truecaller could not confirm your number. Use OTP instead.', 'TRUECALLER_FAILED');
    if (!isIndianMobile(phone)) throw badRequest('Only Indian mobile numbers (+91) can sign in right now', 'PHONE_NOT_ALLOWED');
    return { phoneToken: await issuePhoneProof(deps.redis, phone), expiresInSec: PHONE_PROOF_TTL_SEC };
  });

  app.post('/auth/truecaller/number', { preHandler: appCheck }, async (req) => {
    await enforceLimit(deps, 'auth-ip', req.ip, deps.env.RATE_LIMIT_AUTH_IP_PER_MIN, 60);
    await enforceLimit(deps, 'auth-dev', req.deviceId, deps.env.RATE_LIMIT_AUTH_DEVICE_PER_MIN, 60);
    const body = parse(truecallerNumberBody, req.body);
    if (!deps.truecaller.enabled) throw badRequest('Truecaller sign-in is turned off right now', 'TRUECALLER_DISABLED');
    const phone = await deps.truecaller.verifyNumberToken(body.accessToken);
    if (!phone) throw unauthorized('We could not confirm your number. Please try again.', 'TRUECALLER_FAILED');
    if (!isIndianMobile(phone)) throw badRequest('Only Indian mobile numbers (+91) can sign in right now', 'PHONE_NOT_ALLOWED');
    return { phoneToken: await issuePhoneProof(deps.redis, phone), expiresInSec: PHONE_PROOF_TTL_SEC };
  });

  app.post('/auth/refresh', async (req) => {
    await enforceLimit(deps, 'refresh-ip', req.ip, 30, 60);
    const { refreshToken } = parse(refreshBody, req.body);
    const hash = hashRefresh(deps, refreshToken);
    const session = await deps.db.session.findUnique({ where: { refreshTokenHash: hash }, include: { user: true } });
    if (!session) throw unauthorized('Please sign in again', 'SESSION_EXPIRED');

    // A refresh token that was already rotated is being replayed: somebody
    // has a copy. Kill every session of this user.
    if (session.replacedById || session.revokedAt) {
      if (session.replacedById) {
        await revokeAllSessions(deps.db, session.userId);
        req.log.warn({ userId: session.userId }, 'refresh token reuse detected, all sessions revoked');
      }
      throw unauthorized('Please sign in again', 'SESSION_EXPIRED');
    }
    if (session.expiresAt < new Date()) throw unauthorized('Please sign in again', 'SESSION_EXPIRED');
    if (session.user.status !== 'ACTIVE') throw unauthorized('Please sign in again', 'SESSION_EXPIRED');

    const tokens = await issueSession(deps, session.userId, req.deviceId ?? session.deviceId, req.appVersion, session.familyId);
    // Only one of two parallel refreshes may win.
    const won = await deps.db.session.updateMany({
      where: { id: session.id, replacedById: null, revokedAt: null },
      data: { replacedById: tokens.sessionId, lastUsedAt: new Date() },
    });
    if (won.count !== 1) {
      await deps.db.session.update({ where: { id: tokens.sessionId }, data: { revokedAt: new Date() } });
      throw unauthorized('Please sign in again', 'SESSION_EXPIRED');
    }
    return { accessToken: tokens.accessToken, refreshToken: tokens.refreshToken, expiresIn: tokens.expiresIn };
  });

  app.post('/auth/logout', { preHandler: requireUser }, async (req) => {
    const user = currentUser(req);
    const body = parse(z.object({ fcmToken: z.string().max(4096).optional() }).strict(), req.body);
    const session = await deps.db.session.findUnique({ where: { id: req.sessionId! } });
    if (session) {
      await deps.db.session.updateMany({ where: { familyId: session.familyId, revokedAt: null }, data: { revokedAt: new Date() } });
    }
    if (body.fcmToken) await deps.db.deviceToken.deleteMany({ where: { userId: user.id, fcmToken: body.fcmToken } });
    track(deps, user.id, 'LOGOUT', { deviceId: req.deviceId });
    return { ok: true };
  });
}

export async function consentRequired(deps: Deps, userId: string) {
  const legal = await getSetting(deps.db, 'legal');
  const latest = await deps.db.consentLog.findFirst({
    where: { userId, noticeVersion: legal.privacyVersion, withdrawnAt: null },
  });
  return !latest;
}
