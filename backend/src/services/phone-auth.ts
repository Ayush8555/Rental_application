import { getAuth } from 'firebase-admin/auth';
import { getAppCheck } from 'firebase-admin/app-check';
import type { Env } from '../config/env.ts';
import { randomToken } from '../lib/ids.ts';
import { isIndianMobile } from '../lib/phone.ts';
import { sha256 } from '../lib/crypto.ts';
import type { RedisClient } from './redis.ts';
import { firebaseApp } from './firebase.ts';

export interface VerifiedPhone {
  uid: string;
  phone: string;
}

export interface PhoneAuth {
  // Returns null for any token that is not valid; never throws on bad input.
  verifyIdToken(idToken: string): Promise<VerifiedPhone | null>;
}

export interface AppCheck {
  verify(token: string | undefined): Promise<boolean>;
}

class FirebasePhoneAuth implements PhoneAuth {
  constructor(private env: Env) {}
  async verifyIdToken(idToken: string) {
    try {
      // checkRevoked=true: a user disabled in Firebase cannot keep logging in.
      const decoded = await getAuth(firebaseApp(this.env)).verifyIdToken(idToken, true);
      if (decoded.aud !== this.env.FIREBASE_PROJECT_ID) return null;
      const phone = decoded.phone_number;
      if (!phone || decoded.firebase?.sign_in_provider !== 'phone') return null;
      return { uid: decoded.uid, phone };
    } catch {
      return null;
    }
  }
}

class FirebaseAppCheck implements AppCheck {
  constructor(private env: Env) {}
  async verify(token: string | undefined) {
    if (!token || token.length > 4096) return false;
    try {
      const res = await getAppCheck(firebaseApp(this.env)).verifyToken(token);
      return res.appId.length > 0;
    } catch {
      return false;
    }
  }
}

// Development stand-ins. Config validation refuses AUTH_PROVIDER=dev on
// staging and production, so these can never run against real users.
// Token format: "dev:+919812345678".
class DevPhoneAuth implements PhoneAuth {
  async verifyIdToken(idToken: string) {
    const m = /^dev:(\+\d{8,15})$/.exec(idToken);
    if (!m?.[1]) return null;
    return { uid: `dev-${m[1]}`, phone: m[1] };
  }
}

class DevAppCheck implements AppCheck {
  async verify(token: string | undefined) {
    return token === 'dev-app-check';
  }
}

// A phone proof is what our own checks (SMS OTP, Truecaller) hand back: a
// random, single-use token that stands for "this person showed they hold
// this number" for five minutes. It goes through the same login and
// re-auth paths as a Firebase ID token. Only its hash is stored.
const PROOF_PREFIX = 'pp_';
export const PHONE_PROOF_TTL_SEC = 300;
const proofKey = (token: string) => `pp:${sha256(token)}`;

export async function issuePhoneProof(redis: RedisClient, phone: string): Promise<string> {
  const token = `${PROOF_PREFIX}${randomToken(32)}`;
  await redis.set(proofKey(token), phone, 'EX', PHONE_PROOF_TTL_SEC);
  return token;
}

class ProofOrInner implements PhoneAuth {
  constructor(
    private redis: RedisClient,
    private inner: PhoneAuth,
  ) {}
  async verifyIdToken(idToken: string) {
    if (!idToken.startsWith(PROOF_PREFIX)) return this.inner.verifyIdToken(idToken);
    if (idToken.length > 100) return null;
    // GETDEL: a proof works once, even if two requests race.
    const phone = await this.redis.getdel(proofKey(idToken));
    if (!phone || !isIndianMobile(phone)) return null;
    return { uid: `proof-${sha256(phone).slice(0, 16)}`, phone };
  }
}

export function createPhoneAuth(env: Env, redis: RedisClient): PhoneAuth {
  const inner = env.AUTH_PROVIDER === 'firebase' ? new FirebasePhoneAuth(env) : new DevPhoneAuth();
  return new ProofOrInner(redis, inner);
}

export function createAppCheck(env: Env): AppCheck {
  return env.AUTH_PROVIDER === 'firebase' ? new FirebaseAppCheck(env) : new DevAppCheck();
}

export { isIndianMobile };
