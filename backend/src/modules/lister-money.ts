import { z } from 'zod';
import type { FastifyInstance } from 'fastify';
import type { Deps } from '../deps.ts';
import { requireUser, currentUser, makeAppCheckGuard } from '../plugins/auth.ts';
import { enforceLimit } from '../plugins/limits.ts';
import { badRequest } from '../lib/errors.ts';
import { contactDigitCount, hasMobileNumber, upiHandleHasNumber } from '../lib/phone-guard.ts';
import { DAY_MS, istDay } from '../lib/time.ts';
import { parse } from '../lib/validate.ts';
import { cleanChatText } from './chat.ts';
import { imageUrl } from './serializers.ts';

// The lister's money side: where renters pay (UPI ID) and what they earned.

const IST_MS = 330 * 60_000;
// name@bank. The handle must not be a mobile number: renters see this ID.
const VPA = /^[a-zA-Z0-9][a-zA-Z0-9._-]{1,48}@[a-zA-Z][a-zA-Z0-9]{1,30}$/;
export const IDLE_AFTER_DAYS = 14;

/** UTC instants for the start of an IST calendar month, e.g. "2026-12". */
export function monthRange(month: string) {
  const [y, m] = month.split('-').map(Number) as [number, number];
  const from = new Date(Date.UTC(y, m - 1, 1) - IST_MS);
  const to = new Date(Date.UTC(y, m, 1) - IST_MS);
  return { from, to };
}
export const monthOf = (d: Date) => istDay(d).slice(0, 7);
export function lastMonths(month: string, n: number) {
  const [y, m] = month.split('-').map(Number) as [number, number];
  return Array.from({ length: n }, (_, i) => {
    const d = new Date(Date.UTC(y, m - 1 - (n - 1 - i), 1));
    return d.toISOString().slice(0, 7);
  });
}
const firstName = (n: string | null) => n?.trim().split(/\s+/)[0] ?? '';

export default async function listerMoneyRoutes(app: FastifyInstance, deps: Deps) {
  const appCheck = makeAppCheckGuard(deps);

  // ------------------------------------------------------------ payout UPI

  app.get('/me/payout', { preHandler: requireUser }, async (req) => {
    const u = await deps.db.user.findUniqueOrThrow({ where: { id: currentUser(req).id }, select: { payoutUpi: true, payoutName: true, payoutUpdatedAt: true } });
    return { upi: u.payoutUpi, name: u.payoutName, updatedAt: u.payoutUpdatedAt?.toISOString() ?? null };
  });

  app.put('/me/payout', { preHandler: [requireUser, appCheck] }, async (req) => {
    const me = currentUser(req);
    const body = parse(
      z.object({ upi: z.string().trim().toLowerCase().regex(VPA, 'Type a UPI ID like name@okaxis'), name: z.string().trim().min(2, 'Type the name your UPI app shows').max(60) }).strict(),
      req.body,
    );
    await enforceLimit(deps, 'payout-edit', me.id, 10, 86400, 'You can change this 10 times a day.');
    const handle = body.upi.split('@')[0]!;
    // Renters see this ID, so a phone-number UPI ID would give the number away.
    if (upiHandleHasNumber(handle)) throw badRequest('Use a UPI ID without your mobile number, like name@okaxis. Most UPI apps let you make one.', 'UPI_HAS_NUMBER');
    const name = cleanChatText(body.name).slice(0, 60);
    if (hasMobileNumber(name) || contactDigitCount(name) >= 7) throw badRequest('Type your name only', 'PHONE_NOT_ALLOWED');
    const u = await deps.db.user.update({ where: { id: me.id }, data: { payoutUpi: body.upi, payoutName: name, payoutUpdatedAt: new Date() }, select: { payoutUpi: true, payoutName: true, payoutUpdatedAt: true } });
    return { upi: u.payoutUpi, name: u.payoutName, updatedAt: u.payoutUpdatedAt?.toISOString() ?? null };
  });

  app.delete('/me/payout', { preHandler: [requireUser, appCheck] }, async (req) => {
    const me = currentUser(req);
    await enforceLimit(deps, 'payout-edit', me.id, 10, 86400, 'You can change this 10 times a day.');
    await deps.db.user.update({ where: { id: me.id }, data: { payoutUpi: null, payoutName: null, payoutUpdatedAt: new Date() } });
    return { upi: null, name: null, updatedAt: new Date().toISOString() };
  });

  // ------------------------------------------------------------ earnings

  app.get('/me/earnings', { preHandler: requireUser }, async (req) => {
    const me = currentUser(req);
    const q = parse(z.object({ month: z.string().regex(/^20\d{2}-(0[1-9]|1[0-2])$/).optional() }).strict(), req.query);
    const month = q.month ?? monthOf(new Date());
    const months = lastMonths(month, 6);
    const { from: sixFrom } = monthRange(months[0]!);
    const { from, to } = monthRange(month);

    // Rent the lister confirmed as received (deposits are not earnings).
    const paid = await deps.db.rentalPayment.findMany({
      where: { kind: 'RENT', status: 'RECEIVED', receivedAt: { gte: sixFrom, lt: to }, rental: { ownerId: me.id } },
      select: { amountPaise: true, method: true, receivedAt: true, rental: { select: { listingId: true } } },
      take: 5000,
    });
    const inMonth = paid.filter((p) => p.receivedAt! >= from);
    const sum = (xs: typeof paid) => xs.reduce((n, p) => n + p.amountPaise, 0);

    // Most rented items over the last 90 days (by bookings), with what they earned this month.
    const since90 = new Date(to.getTime() - 90 * DAY_MS);
    const booked = await deps.db.rental.groupBy({
      by: ['listingId'],
      where: { ownerId: me.id, status: { in: ['CONFIRMED', 'ACTIVE', 'RETURNED'] }, startDate: { gte: since90, lt: to } },
      _count: { _all: true },
      orderBy: { _count: { listingId: 'desc' } },
      take: 3,
    });
    // Live items listed for 2+ weeks that were never booked: suggest a boost.
    const idle = await deps.db.listing.findMany({
      where: {
        userId: me.id,
        status: 'LIVE',
        publishedAt: { lte: new Date(Date.now() - IDLE_AFTER_DAYS * DAY_MS) },
        rentals: { none: { status: { in: ['CONFIRMED', 'ACTIVE', 'RETURNED'] } } },
      },
      orderBy: { publishedAt: 'asc' },
      take: 50,
      select: { id: true, title: true, publishedAt: true, viewCount: true, featuredUntil: true, images: { orderBy: { sortOrder: 'asc' }, take: 1, select: { storageKey: true } } },
    });
    const top = booked.length
      ? await deps.db.listing.findMany({ where: { id: { in: booked.map((b) => b.listingId) }, userId: me.id }, select: { id: true, title: true, images: { orderBy: { sortOrder: 'asc' }, take: 1, select: { storageKey: true } } } })
      : [];
    // Bookings whose rent is not marked received yet (the lister may have forgotten).
    const unpaid = await deps.db.rental.findMany({
      where: {
        ownerId: me.id,
        status: { in: ['ACTIVE', 'RETURNED'] },
        rentPaise: { gt: 0 },
        startDate: { gte: new Date(Date.now() - 60 * DAY_MS) },
        payments: { none: { kind: 'RENT', status: 'RECEIVED' } },
      },
      orderBy: { startDate: 'desc' },
      take: 20,
      select: { id: true, chatId: true, rentPaise: true, startDate: true, listing: { select: { title: true } }, seeker: { select: { name: true } } },
    });
    const thumb = async (imgs: Array<{ storageKey: string }>) => (imgs[0] ? imageUrl(deps.storage, imgs[0].storageKey) : null);

    return {
      month,
      earnedPaise: sum(inMonth),
      upiPaise: sum(inMonth.filter((p) => p.method === 'UPI')),
      cashPaise: sum(inMonth.filter((p) => p.method === 'CASH')),
      rentals: inMonth.length,
      months: months.map((m) => {
        const r = monthRange(m);
        return { month: m, earnedPaise: sum(paid.filter((p) => p.receivedAt! >= r.from && p.receivedAt! < r.to)) };
      }),
      topItems: await Promise.all(
        booked.map(async (b) => {
          const l = top.find((x) => x.id === b.listingId);
          return {
            id: b.listingId,
            title: l?.title ?? '',
            thumbnail: l ? await thumb(l.images) : null,
            bookings: b._count._all,
            earnedPaise: sum(inMonth.filter((p) => p.rental.listingId === b.listingId)),
          };
        }),
      ),
      idleItems: await Promise.all(
        idle.map(async (l) => ({
          id: l.id,
          title: l.title,
          thumbnail: await thumb(l.images),
          daysListed: Math.floor((Date.now() - l.publishedAt!.getTime()) / DAY_MS),
          views: l.viewCount,
          boosted: !!l.featuredUntil && l.featuredUntil > new Date(),
        })),
      ),
      unpaid: unpaid.map((r) => ({
        rentalId: r.id,
        chatId: r.chatId,
        item: r.listing.title,
        renter: firstName(r.seeker.name),
        startDate: r.startDate.toISOString().slice(0, 10),
        rentPaise: r.rentPaise,
      })),
    };
  });
}
