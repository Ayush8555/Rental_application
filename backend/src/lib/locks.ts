import type { Prisma } from '../services/db.ts';
import type { Deps } from '../deps.ts';

/**
 * Runs `fn` in a transaction that first takes a Postgres advisory lock on `key`.
 * Every "count, then write if under the limit" check must run inside one of
 * these, with the same key for the same limit, so parallel requests are
 * checked one after the other instead of all seeing the old count.
 * The lock is released when the transaction ends.
 */
export async function withLock<T>(db: Deps['db'], key: string, fn: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
  return db.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${key}))`;
    return fn(tx);
  });
}
