import type { Redis } from 'ioredis';
import { burnTime, hashPassword, verifyPassword } from '../modules/admin/passwords.ts';

// App users' passwords. The owner's rule: any password the person likes, as
// long as it has at least one special character (no forced capitals). On top
// of that we keep a floor that stops the guesses every attacker tries first.

export const PASSWORD_MIN = 8;
export const PASSWORD_MAX = 64;

// The same text must always give the same hash, whatever keyboard typed it
// (for example Hindi characters that can be typed two ways).
const norm = (p: string) => p.normalize('NFKC');

// Leaked-list favourites that pass the "special character" rule, plus local ones.
const COMMON = new Set(
  [
    'password@1', 'password@12', 'password@123', 'password@1234', 'password@12345', 'p@ssw0rd', 'p@ssword', 'p@ssw0rd1',
    'p@ssw0rd123', 'p@ssword123', 'passw0rd@', 'admin@123', 'admin@1234', 'admin@12345', 'welcome@1', 'welcome@123',
    'welcome@1234', 'india@123', 'india@1234', 'india@12345', 'bharat@123', 'qwerty@123', 'qwerty@1234', 'qwerty@12',
    'abc@1234', 'abcd@1234', 'abcd@123', 'abc@12345', 'test@123', 'test@1234', 'user@123', 'user@1234', 'love@123',
    'iloveyou@1', 'iloveyou@123', 'sairam@123', 'krishna@123', 'shivam@123', 'radhe@123', 'jaishreeram@1', 'ganesh@123',
    'hello@123', 'hello@1234', 'pass@123', 'pass@1234', 'pass@word1', 'changeme@1', 'letmein@1', 'mobile@123',
    'quickett@1', 'quickett@12', 'quickett@123', 'quickett@1234', 'rentnook@123', 'rent@1234', 'rent@12345',
    '12345678@', '@12345678', '123456789@', '1234@5678', '1234567@8', '@1234567', '1234567@', '!@#$%^&*', '!@#$%^&*()',
    '1q2w3e4r@', 'zaq1@wsx', '1qaz@wsx', 'asdf@1234', 'qwer@1234',
  ].map((p) => p.toLowerCase()),
);

const SPECIAL = /[^\p{L}\p{M}\p{N}\s]/u;
const CONTROL = /[\p{Cc}\p{Cf}]/u;

// Returns a message the user can act on, or null when the password is fine.
export function userPasswordProblem(password: string, phone10: string): string | null {
  const p = norm(password);
  if (p.length < PASSWORD_MIN) return `Use at least ${PASSWORD_MIN} characters`;
  if (p.length > PASSWORD_MAX) return `Use at most ${PASSWORD_MAX} characters`;
  if (CONTROL.test(p)) return 'Remove the hidden characters from the password';
  if (!SPECIAL.test(p)) return 'Add at least one special character, like @ # $ or !';
  if (p.trim().length === 0) return 'The password cannot be only spaces';
  const lower = p.toLowerCase();
  if (COMMON.has(lower)) return 'This password is too common. Pick one that is harder to guess';
  if (/^(.)\1+$/u.test(p) || new Set(p).size < 4) return 'This password is too simple. Mix more characters';
  if (phone10 && (p.includes(phone10) || p.includes(phone10.slice(-6)))) return 'Do not use your mobile number in the password';
  return null;
}

export const hashUserPassword = (p: string) => hashPassword(norm(p));
export const checkUserPassword = (hash: string, p: string) => verifyPassword(hash, norm(p));
// Same work as a real check, so "no such account" is not faster than "wrong password".
export const burnPasswordTime = (p: string) => burnTime(norm(p));

// ---------------------------------------------------------------- lockout
// Wrong passwords per mobile number (an HMAC of it, the same whether or not the
// number has an account, so the lock says nothing about who is registered),
// counted for 24 hours. Every 5th one locks the account for 15 minutes. The
// lock grows (1 hour, then 24 hours) only when the failures came from 3 or more
// different phones or networks, which is what a real attack looks like; a
// stranger with one or two phones gets 15 minutes at most. Phones that have
// signed in to the account before are never locked out (see auth-password.ts).
// A correct password or a reset by OTP clears it.
const FAIL_WINDOW_SEC = 24 * 3600;
export const FAILS_PER_LOCK = 5;
const SOURCES_TO_ESCALATE = 3;
const lockSeconds = (fails: number, sources: number) =>
  sources < SOURCES_TO_ESCALATE || fails <= 5 ? 15 * 60 : fails <= 10 ? 3600 : 24 * 3600;
const failKey = (lockId: string) => `pwf:${lockId}`;
const lockKey = (lockId: string) => `pwl:${lockId}`;
const sourceKey = (lockId: string) => `pws:${lockId}`;

export async function lockedForSec(redis: Redis, lockId: string): Promise<number> {
  const ttl = await redis.ttl(lockKey(lockId));
  return ttl > 0 ? ttl : 0;
}

// Records a wrong password. `source` names where it came from (a hash of the
// device id, or of the IP without one). Returns the lock length if this one locked the account.
export async function recordWrongPassword(redis: Redis, lockId: string, source = 'unknown'): Promise<{ lockedSec: number; triesLeft: number }> {
  const n = await redis.incr(failKey(lockId));
  if (n === 1) await redis.expire(failKey(lockId), FAIL_WINDOW_SEC);
  await redis.sadd(sourceKey(lockId), source);
  await redis.expire(sourceKey(lockId), FAIL_WINDOW_SEC);
  if (n % FAILS_PER_LOCK === 0) {
    const sec = lockSeconds(n, await redis.scard(sourceKey(lockId)));
    await redis.set(lockKey(lockId), '1', 'EX', sec);
    return { lockedSec: sec, triesLeft: 0 };
  }
  return { lockedSec: 0, triesLeft: FAILS_PER_LOCK - (n % FAILS_PER_LOCK) };
}

export async function clearWrongPasswords(redis: Redis, lockId: string) {
  await redis.del(failKey(lockId), lockKey(lockId), sourceKey(lockId));
}

export const lockMessage = (sec: number) => {
  const min = Math.max(1, Math.ceil(sec / 60));
  const when = min >= 60 ? `${Math.ceil(min / 60)} hour(s)` : `${min} minute(s)`;
  return `Too many wrong passwords. Try again in ${when}, or use "Forgot password" to set a new one with an OTP.`;
};
