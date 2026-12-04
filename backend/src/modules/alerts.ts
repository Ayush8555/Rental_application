import { createHash } from 'node:crypto';
import { z } from 'zod';
import type { FastifyInstance } from 'fastify';
import type { Deps } from '../deps.ts';
import { currentUser, requireUser } from '../plugins/auth.ts';
import { enforceLimit } from '../plugins/limits.ts';
import { badRequest, conflict, notFound } from '../lib/errors.ts';
import { clampLimit, decodeCursor, encodeCursor } from '../lib/cursor.ts';
import { DAY_MS, istDay } from '../lib/time.ts';
import { parse } from '../lib/validate.ts';
import { withLock } from '../lib/locks.ts';
import { cleanQuery } from '../services/activity.ts';
import type { Listing } from '../services/db.ts';

// "Tell me when one comes": saved search filters. When an item goes live for
// the first time, matching alerts get a push (rate limited per alert and per day).

export const ALERT_DAYS = 90;
export const MAX_ALERTS = 10;
const ALERT_GAP_MS = 6 * 3600 * 1000;
const PUSHES_PER_DAY = 5;

const createBody = z
  .object({
    city: z.uuid(),
    category: z.uuid().optional(),
    q: z.string().trim().max(60).optional(),
    // Rupees, like the search filter.
    max: z.number().int().min(1).max(1_000_000).optional(),
    period: z.enum(['day', 'week', 'month']).optional(),
    verified: z.boolean().optional(),
  })
  .strict();

type AlertFields = { cityId: string; categoryId: string | null; query: string | null; maxPaise: number | null; period: string | null; verifiedOnly: boolean };

const keyOf = (a: AlertFields) =>
  createHash('sha256')
    .update(JSON.stringify([a.cityId, a.categoryId, a.query?.toLowerCase() ?? null, a.maxPaise, a.period, a.verifiedOnly]))
    .digest('hex')
    .slice(0, 32);

export default async function alertRoutes(app: FastifyInstance, deps: Deps) {
  const serialize = async (a: AlertFields & { id: string; matchCount: number; lastNotifiedAt: Date | null; expiresAt: Date; createdAt: Date }) => {
    const [city, category] = await Promise.all([
      deps.db.city.findUnique({ where: { id: a.cityId }, select: { id: true, name: true } }),
      a.categoryId ? deps.db.category.findUnique({ where: { id: a.categoryId }, select: { id: true, name: true, nameHi: true } }) : null,
    ]);
    return {
      id: a.id,
      city,
      category,
      q: a.query,
      maxPaise: a.maxPaise,
      period: a.period,
      verified: a.verifiedOnly,
      matches: a.matchCount,
      lastMatchAt: a.lastNotifiedAt?.toISOString() ?? null,
      expiresAt: a.expiresAt.toISOString(),
      createdAt: a.createdAt.toISOString(),
    };
  };

  app.post('/alerts', { preHandler: requireUser }, async (req) => {
    const user = currentUser(req);
    const body = parse(createBody, req.body);
    await enforceLimit(deps, 'alert-create', user.id, 20, 86400, 'You can save 20 alerts a day.');
    const city = await deps.db.city.findUnique({ where: { id: body.city } });
    if (!city || !city.isOpen) throw badRequest('Pick a city where Quickett is open', 'CITY_CLOSED');
    if (body.category && !(await deps.db.category.findFirst({ where: { id: body.category, isActive: true } }))) throw badRequest('Unknown category', 'BAD_CATEGORY');
    const query = cleanQuery(body.q);
    if (!query && !body.category) throw badRequest('Add a word or pick a category', 'ALERT_TOO_WIDE');
    const fields: AlertFields = {
      cityId: city.id,
      categoryId: body.category ?? null,
      query,
      maxPaise: body.max ? body.max * 100 : null,
      period: body.max ? (body.period ?? 'day') : null,
      verifiedOnly: body.verified ?? false,
    };
    const now = new Date();
    const key = keyOf(fields);
    // Count and write under one lock per person: parallel creates cannot pass MAX_ALERTS.
    const row = await withLock(deps.db, `alerts:${user.id}`, async (tx) => {
      const live = await tx.searchAlert.count({ where: { userId: user.id, expiresAt: { gt: now } } });
      const same = await tx.searchAlert.findUnique({ where: { userId_key: { userId: user.id, key } } });
      if (same && same.expiresAt > now) throw conflict('You already have this alert', 'ALERT_EXISTS');
      if (live >= MAX_ALERTS) throw badRequest(`You can keep ${MAX_ALERTS} alerts. Delete one first.`, 'ALERT_LIMIT');
      const expiresAt = new Date(now.getTime() + ALERT_DAYS * DAY_MS);
      // An expired alert with the same filters is started again.
      return same
        ? tx.searchAlert.update({ where: { id: same.id }, data: { expiresAt, matchCount: 0, lastNotifiedAt: null, createdAt: now } })
        : tx.searchAlert.create({ data: { ...fields, userId: user.id, key, expiresAt } });
    });
    return serialize(row);
  });

  app.get('/alerts/mine', { preHandler: requireUser }, async (req) => {
    const user = currentUser(req);
    const q = parse(z.object({ cursor: z.string().max(200).optional(), limit: z.coerce.number().int().optional() }).strict(), req.query);
    const take = clampLimit(q.limit);
    const offset = decodeCursor(q.cursor);
    const where = { userId: user.id, expiresAt: { gt: new Date() } };
    const [rows, total] = await Promise.all([
      deps.db.searchAlert.findMany({ where, orderBy: { createdAt: 'desc' }, skip: offset, take: take + 1 }),
      deps.db.searchAlert.count({ where }),
    ]);
    const items = await Promise.all(rows.slice(0, take).map(serialize));
    return { items, total, nextCursor: rows.length > take ? encodeCursor(offset + take) : null };
  });

  app.delete('/alerts/:id', { preHandler: requireUser }, async (req) => {
    const user = currentUser(req);
    const { id } = parse(z.object({ id: z.uuid() }).strict(), req.params);
    await enforceLimit(deps, 'alert-delete', user.id, 60, 3600);
    // Someone else's alert looks the same as a missing one.
    const res = await deps.db.searchAlert.deleteMany({ where: { id, userId: user.id } });
    if (!res.count) throw notFound('Alert not found', 'ALERT_NOT_FOUND');
    return { ok: true };
  });
}

/** Called when an item goes live for the first time. Never throws. */
export async function queueAlertMatch(deps: Pick<Deps, 'jobs'>, listingId: string) {
  await deps.jobs.enqueue('alert-match', { listingId }).catch(() => undefined);
}

const rentFor = (l: Listing, period: string | null) =>
  period === 'week' ? l.rentWeekPaise : period === 'month' ? l.rentMonthPaise : period === 'day' ? l.rentDayPaise : l.minRentPaise;

/** Every word of the alert appears in the title or description. */
export function wordsMatch(query: string | null, l: { title: string; description: string }) {
  if (!query) return true;
  const hay = `${l.title} ${l.description}`.toLowerCase();
  return query
    .toLowerCase()
    .split(/\s+/)
    .filter((w) => w.length >= 2 && w !== '#')
    .every((w) => hay.includes(w));
}

export async function runAlertMatch(deps: Deps, listingId: string, now = new Date()) {
  // Once per item, ever, even if it goes off and live again.
  if ((await deps.redis.set(`alerted:${listingId}`, '1', 'EX', 60 * 86400, 'NX')) !== 'OK') return { sent: 0, skipped: 'already' };
  const l = await deps.db.listing.findUnique({ where: { id: listingId }, include: { user: { select: { id: true, idVerified: true, status: true } }, city: { select: { isOpen: true } } } });
  if (!l || l.status !== 'LIVE' || !l.city.isOpen || l.user.status !== 'ACTIVE') return { sent: 0, skipped: 'not-live' };
  const alerts = await deps.db.searchAlert.findMany({
    where: { cityId: l.cityId, expiresAt: { gt: now }, userId: { not: l.userId }, OR: [{ categoryId: null }, { categoryId: l.categoryId }] },
    take: 2000,
  });
  if (!alerts.length) return { sent: 0 };
  const blocks = await deps.db.block.findMany({ where: { OR: [{ blockerId: l.userId }, { blockedId: l.userId }] }, select: { blockerId: true, blockedId: true } });
  const blocked = new Set(blocks.flatMap((b) => [b.blockerId, b.blockedId]));
  const day = istDay(now);
  const done = new Set<string>();
  let sent = 0;
  for (const a of alerts) {
    if (done.has(a.userId) || blocked.has(a.userId)) continue;
    if (a.verifiedOnly && !l.user.idVerified) continue;
    if (a.maxPaise !== null) {
      const rent = rentFor(l, a.period);
      if (rent === null || rent > a.maxPaise) continue;
    }
    if (!wordsMatch(a.query, l)) continue;
    if (a.lastNotifiedAt && now.getTime() - a.lastNotifiedAt.getTime() < ALERT_GAP_MS) continue;
    const dayKey = `alertpush:${a.userId}:${day}`;
    const n = await deps.redis.incr(dayKey);
    if (n === 1) await deps.redis.expire(dayKey, 26 * 3600);
    if (n > PUSHES_PER_DAY) continue;
    // Conditional update: a second worker run does not send twice.
    const upd = await deps.db.searchAlert.updateMany({
      where: { id: a.id, OR: [{ lastNotifiedAt: null }, { lastNotifiedAt: { lt: new Date(now.getTime() - ALERT_GAP_MS) } }] },
      data: { lastNotifiedAt: now, matchCount: { increment: 1 } },
    });
    if (!upd.count) continue;
    done.add(a.userId);
    await deps.notifier.toUser(a.userId, 'ALERT_MATCH', { title: l.title }, { listingId: l.id, alertId: a.id }).catch(() => undefined);
    sent++;
  }
  return { sent };
}
