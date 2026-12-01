import type { RedisClient } from '../services/redis.ts';

// Two small caches for public, read-heavy data.
//
// shared(): Redis, so every API process sees the same copy. Used for search
// pages and the featured row. Short TTLs (seconds), so a change made in the
// admin panel shows up quickly without any invalidation logic.
//
// local(): per-process memory for tiny lists that every request needs
// (cities, categories). Saves a Redis round trip too.

// Bumped after any write that can change what search shows (a listing,
// city, user or payment changed). Part of every search cache key, so old
// pages are simply never read again.
export async function searchGen(redis: RedisClient) {
  try {
    return (await redis.get('c:gen')) ?? '0';
  } catch {
    return 'x';
  }
}

export function bumpSearchGen(redis: RedisClient) {
  return redis.incr('c:gen').catch(() => undefined);
}

export async function shared<T>(redis: RedisClient, key: string, ttlSec: number, load: () => Promise<T>): Promise<T> {
  try {
    const hit = await redis.get(`c:${key}`);
    if (hit) return JSON.parse(hit) as T;
  } catch {
    // Redis hiccup: fall through to the database rather than failing the request.
  }
  const value = await load();
  redis.set(`c:${key}`, JSON.stringify(value), 'EX', ttlSec).catch(() => undefined);
  return value;
}

const mem = new Map<string, { at: number; value: unknown; pending?: Promise<unknown> }>();

export async function local<T>(key: string, ttlMs: number, load: () => Promise<T>): Promise<T> {
  const e = mem.get(key);
  if (e && Date.now() - e.at < ttlMs) return e.value as T;
  if (e?.pending) return e.pending as Promise<T>;
  // One load at a time per key, so a cold cache under load does not stampede the database.
  const pending = load().then(
    (value) => {
      mem.set(key, { at: Date.now(), value });
      return value;
    },
    (err) => {
      mem.delete(key);
      throw err;
    },
  );
  mem.set(key, { at: e?.at ?? 0, value: e?.value, pending });
  return pending;
}

export function clearLocal() {
  mem.clear();
}
