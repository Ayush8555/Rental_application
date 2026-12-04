import type { FastifyInstance } from 'fastify';
import type { Deps } from '../deps.ts';
import { requireUser, currentUser } from '../plugins/auth.ts';
import { DAY_MS } from '../lib/time.ts';
import { ratingOf } from './serializers.ts';

// Lister trust level. Five plain checks anyone can understand; no hidden score.
//   all five        -> Trusted lister
//   two or more     -> Rising lister
//   fewer than two  -> New lister

export const TRUST_RULES = { rentals: 3, rating: 4.3, ratings: 3, replyRate: 70, memberDays: 30 } as const;

export type TrustCheck = 'ID' | 'RENTALS' | 'RATING' | 'REPLIES' | 'MEMBER';
export type TrustLevel = 'NEW' | 'RISING' | 'TRUSTED';

export interface TrustInput {
  idVerified: boolean;
  createdAt: Date;
  ratingSum: number;
  ratingCount: number;
  replyRate: number | null;
}

export function trustOf(u: TrustInput, rentalsDone: number, now = Date.now()) {
  const rating = ratingOf(u);
  const memberDays = Math.floor((now - u.createdAt.getTime()) / DAY_MS);
  const checks: Array<{ key: TrustCheck; done: boolean }> = [
    { key: 'ID', done: u.idVerified },
    { key: 'RENTALS', done: rentalsDone >= TRUST_RULES.rentals },
    { key: 'RATING', done: rating.count >= TRUST_RULES.ratings && (rating.avg ?? 0) >= TRUST_RULES.rating },
    { key: 'REPLIES', done: (u.replyRate ?? 0) >= TRUST_RULES.replyRate },
    { key: 'MEMBER', done: memberDays >= TRUST_RULES.memberDays },
  ];
  const done = checks.filter((c) => c.done).length;
  const level: TrustLevel = done === checks.length ? 'TRUSTED' : done >= 2 ? 'RISING' : 'NEW';
  return {
    level,
    // Profile strength for the lister's own screen, 0 to 100 in steps of 20.
    strength: done * 20,
    checks,
    facts: { verified: u.idVerified, rentalsDone, rating, replyRate: u.replyRate, memberSince: u.createdAt.toISOString().slice(0, 7) },
  };
}

/** Public part: level and facts only (no checklist). */
export const publicTrust = (t: ReturnType<typeof trustOf>) => ({ level: t.level, facts: t.facts });

export const rentalsDoneOf = (deps: Deps, ownerId: string) => deps.db.rental.count({ where: { ownerId, status: 'RETURNED' } });

export default async function trustRoutes(app: FastifyInstance, deps: Deps) {
  // The lister's own profile strength with what is left to do.
  app.get('/me/trust', { preHandler: requireUser }, async (req) => {
    const me = currentUser(req);
    const u = await deps.db.user.findUniqueOrThrow({ where: { id: me.id }, select: { idVerified: true, createdAt: true, ratingSum: true, ratingCount: true, replyRate: true } });
    const t = trustOf(u, await rentalsDoneOf(deps, me.id));
    return { ...t, rules: TRUST_RULES };
  });
}
