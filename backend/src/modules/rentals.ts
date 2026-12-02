import { z } from 'zod';
import type { FastifyInstance } from 'fastify';
import type { Deps } from '../deps.ts';
import { requireUser, currentUser, makeAppCheckGuard } from '../plugins/auth.ts';
import { enforceLimit } from '../plugins/limits.ts';
import { badRequest, conflict, forbidden, notFound } from '../lib/errors.ts';
import { clampLimit, decodeCursor, encodeCursor } from '../lib/cursor.ts';
import { hasMobileNumber } from '../lib/phone-guard.ts';
import { DAY_MS, istDay } from '../lib/time.ts';
import { parse } from '../lib/validate.ts';
import { Prisma, type Rental } from '../services/db.ts';

type Tx = Prisma.TransactionClient;
import { claimUploads } from './uploads.ts';
import { cleanChatText, PHONE_BLOCKED_MESSAGE } from './chat.ts';
import { ratingOf } from './serializers.ts';

// Rentals agreed inside a chat (owner proposes, seeker confirms), handover
// and return with photos, then ratings both ways. Quickett never holds the
// money; the amounts are what the two people agreed, kept so nobody forgets.

export const MAX_DAYS = 90;
export const BOOK_AHEAD_DAYS = 180;
const REVIEW_WINDOW_DAYS = 30;
export const OPEN: Rental['status'][] = ['CONFIRMED', 'ACTIVE'];

export const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use a date like 2026-12-24');
export const asDate = (d: string) => new Date(`${d}T00:00:00.000Z`);
export const ymd = (d: Date) => d.toISOString().slice(0, 10);
export const todayIst = () => asDate(istDay());
const firstName = (n: string | null) => n?.trim().split(/\s+/)[0] ?? '';
const idParams = z.object({ id: z.uuid() }).strict();

function cleanNote(raw: string | undefined) {
  if (raw === undefined) return null;
  const t = cleanChatText(raw).slice(0, 300);
  if (!t) return null;
  if (hasMobileNumber(t)) throw badRequest(PHONE_BLOCKED_MESSAGE, 'PHONE_NOT_ALLOWED');
  return t;
}

/** Days between two dates, both counted (24 Dec to 26 Dec is 3 days). */
export const rentalDays = (start: Date, end: Date) => Math.round((end.getTime() - start.getTime()) / DAY_MS) + 1;

/** Rent for the period from the listing's own rates: cheapest mix of months, weeks and days. */
export function suggestRent(l: { rentDayPaise: number | null; rentWeekPaise: number | null; rentMonthPaise: number | null }, days: number) {
  const d = l.rentDayPaise, w = l.rentWeekPaise, m = l.rentMonthPaise;
  const unitDay = d ?? (w ? Math.ceil(w / 7) : m ? Math.ceil(m / 30) : 0);
  let best = unitDay * days;
  if (w) best = Math.min(best, Math.floor(days / 7) * w + Math.min((days % 7) * unitDay, w));
  if (m) best = Math.min(best, Math.floor(days / 30) * m + Math.min(((days % 30) % 7) * unitDay + Math.floor((days % 30) / 7) * (w ?? 7 * unitDay), m));
  return Math.max(0, Math.round(best));
}

/** Blocks overlapping bookings: one transaction at a time per listing, then check. */
async function lockAndCheck(tx: Tx, listingId: string, start: Date, end: Date, exceptId?: string) {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${listingId}))`;
  const clash = await tx.rental.findFirst({
    where: { listingId, status: { in: OPEN }, id: exceptId ? { not: exceptId } : undefined, startDate: { lte: end }, endDate: { gte: start } },
    select: { startDate: true, endDate: true },
  });
  if (clash) throw conflict(`Already booked from ${ymd(clash.startDate)} to ${ymd(clash.endDate)}`, 'DATES_TAKEN');
}

export default async function rentalRoutes(app: FastifyInstance, deps: Deps) {
  const appCheck = makeAppCheckGuard(deps);
  const hub = deps.chatHub;

  const photoUrls = (keys: string[]) => Promise.all(keys.map((k) => deps.storage.signGet('private', k, 3600)));

  async function serialize(r: Rental & { listing: { id: string; title: string }; owner: { name: string | null }; seeker: { name: string | null }; reviews: Array<{ authorId: string; rating: number; text: string | null }> }, viewerId: string) {
    const me = r.ownerId === viewerId ? 'owner' : 'seeker';
    const mine = r.reviews.find((x) => x.authorId === viewerId);
    const theirs = r.reviews.find((x) => x.authorId !== viewerId);
    const reviewOpen = r.status === 'RETURNED' && !mine && !!r.returnedAt && Date.now() - r.returnedAt.getTime() < REVIEW_WINDOW_DAYS * DAY_MS;
    return {
      id: r.id,
      chatId: r.chatId,
      role: me,
      listing: { id: r.listing.id, title: r.listing.title },
      otherName: firstName(me === 'owner' ? r.seeker.name : r.owner.name),
      startDate: ymd(r.startDate),
      endDate: ymd(r.endDate),
      days: rentalDays(r.startDate, r.endDate),
      rentPaise: r.rentPaise,
      depositPaise: r.depositPaise,
      note: r.note,
      status: r.status,
      handedAt: r.handedAt?.toISOString() ?? null,
      returnedAt: r.returnedAt?.toISOString() ?? null,
      handoverNote: r.handoverNote,
      returnNote: r.returnNote,
      // Private photos, signed for an hour, only ever sent to the two people in the rental.
      handoverPhotos: await photoUrls(r.handoverPhotos),
      returnPhotos: await photoUrls(r.returnPhotos),
      myReview: mine ? { rating: mine.rating, text: mine.text } : null,
      theirReview: theirs ? { rating: theirs.rating, text: theirs.text } : null,
      can: {
        confirm: me === 'seeker' && r.status === 'PROPOSED',
        decline: me === 'seeker' && r.status === 'PROPOSED',
        cancel: (me === 'owner' && r.status === 'PROPOSED') || r.status === 'CONFIRMED',
        handover: me === 'owner' && r.status === 'CONFIRMED' && r.startDate.getTime() - todayIst().getTime() <= DAY_MS,
        markReturned: me === 'owner' && r.status === 'ACTIVE',
        review: reviewOpen,
      },
    };
  }

  const include = {
    listing: { select: { id: true, title: true } },
    owner: { select: { name: true } },
    seeker: { select: { name: true } },
    reviews: { select: { authorId: true, rating: true, text: true } },
  } satisfies Prisma.RentalInclude;

  async function load(id: string, userId: string) {
    const r = await deps.db.rental.findUnique({ where: { id }, include });
    // Only the owner and the seeker of this rental; everyone else gets 404.
    if (!r || (r.ownerId !== userId && r.seekerId !== userId)) throw notFound('Rental not found', 'RENTAL_NOT_FOUND');
    return r;
  }

  async function notBlocked(a: string, b: string) {
    const n = await deps.db.block.count({ where: { OR: [{ blockerId: a, blockedId: b }, { blockerId: b, blockedId: a }] } });
    if (n) throw forbidden("You can't do this with this person", 'CHAT_BLOCKED');
  }

  async function tell(r: Rental, toId: string, type: string, vars: Record<string, string>) {
    await Promise.all([
      deps.notifier.toUser(toId, type, vars, { rentalId: r.id, ...(r.chatId ? { chatId: r.chatId } : {}) }).catch(() => undefined),
      r.chatId ? hub.send(toId, { type: 'chat', chatId: r.chatId }) : Promise.resolve(0),
    ]);
  }

  const datesText = (r: Rental) => `${ymd(r.startDate)} to ${ymd(r.endDate)}`;

  // ------------------------------------------------------------ propose (owner)

  app.post('/chats/:id/rentals', { preHandler: [requireUser, appCheck] }, async (req) => {
    const user = currentUser(req);
    const { id } = parse(idParams, req.params);
    const body = parse(
      z.object({ startDate: day, endDate: day, rentPaise: z.number().int().min(0).max(100_000_000).optional(), depositPaise: z.number().int().min(0).max(100_000_000).optional(), note: z.string().max(600).optional() }).strict(),
      req.body,
    );
    const chat = await deps.db.chat.findUnique({ where: { id }, include: { listing: true } });
    if (!chat || (chat.ownerId !== user.id && chat.seekerId !== user.id)) throw notFound('Chat not found', 'CHAT_NOT_FOUND');
    if (chat.ownerId !== user.id) throw forbidden('Only the owner of the item sends the rental dates', 'OWNER_ONLY');
    await notBlocked(chat.ownerId, chat.seekerId);
    if (!['LIVE', 'RENTED_OUT'].includes(chat.listing.status)) throw badRequest('This item is not listed right now', 'LISTING_GONE');
    await enforceLimit(deps, 'rental-propose', user.id, 30, 3600);

    const start = asDate(body.startDate), end = asDate(body.endDate), today = todayIst();
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || ymd(start) !== body.startDate || ymd(end) !== body.endDate) throw badRequest('Pick real dates', 'BAD_DATES');
    if (start < today) throw badRequest('The start date has already passed', 'BAD_DATES');
    if (end < start) throw badRequest('The return date must be after the start date', 'BAD_DATES');
    if (start.getTime() - today.getTime() > BOOK_AHEAD_DAYS * DAY_MS) throw badRequest(`Rentals can be booked up to ${BOOK_AHEAD_DAYS} days ahead`, 'BAD_DATES');
    const days = rentalDays(start, end);
    if (days > MAX_DAYS) throw badRequest(`A rental can be at most ${MAX_DAYS} days`, 'BAD_DATES');
    const note = cleanNote(body.note);
    const rent = body.rentPaise ?? suggestRent(chat.listing, days);
    if (rent % 100 !== 0) throw badRequest('Use whole rupees', 'BAD_AMOUNT');
    const deposit = body.depositPaise ?? chat.listing.depositPaise ?? 0;
    if (deposit % 100 !== 0) throw badRequest('Use whole rupees', 'BAD_AMOUNT');

    const r = await deps.db.$transaction(async (tx) => {
      await lockAndCheck(tx, chat.listingId, start, end);
      // A new proposal replaces the one still waiting in this chat.
      await tx.rental.updateMany({ where: { chatId: id, status: 'PROPOSED' }, data: { status: 'CANCELLED', closedAt: new Date(), closedBy: user.id } });
      return tx.rental.create({
        data: { chatId: id, listingId: chat.listingId, ownerId: chat.ownerId, seekerId: chat.seekerId, startDate: start, endDate: end, rentPaise: rent, depositPaise: deposit, note },
        include,
      });
    });
    await tell(r, chat.seekerId, 'RENTAL_PROPOSED', { name: firstName(user.name) || 'The owner', item: chat.listing.title, dates: datesText(r) });
    return serialize(r, user.id);
  });

  app.get('/chats/:id/rentals', { preHandler: requireUser }, async (req) => {
    const user = currentUser(req);
    const { id } = parse(idParams, req.params);
    const chat = await deps.db.chat.findUnique({ where: { id }, select: { ownerId: true, seekerId: true } });
    if (!chat || (chat.ownerId !== user.id && chat.seekerId !== user.id)) throw notFound('Chat not found', 'CHAT_NOT_FOUND');
    const rows = await deps.db.rental.findMany({ where: { chatId: id }, orderBy: { proposedAt: 'desc' }, take: 20, include });
    return { items: await Promise.all(rows.map((r) => serialize(r, user.id))) };
  });

  // ------------------------------------------------------------ answer, cancel

  app.post('/rentals/:id/confirm', { preHandler: [requireUser, appCheck] }, async (req) => {
    const user = currentUser(req);
    const { id } = parse(idParams, req.params);
    const r0 = await load(id, user.id);
    if (r0.seekerId !== user.id) throw forbidden('Only the person renting can confirm', 'SEEKER_ONLY');
    if (r0.status !== 'PROPOSED') throw badRequest('This rental can no longer be confirmed', 'BAD_STATE');
    if (r0.startDate < todayIst()) throw badRequest('These dates have passed. Ask for new dates.', 'BAD_DATES');
    await notBlocked(r0.ownerId, r0.seekerId);
    const r = await deps.db.$transaction(async (tx) => {
      await lockAndCheck(tx, r0.listingId, r0.startDate, r0.endDate, r0.id);
      const u = await tx.rental.updateMany({ where: { id, status: 'PROPOSED' }, data: { status: 'CONFIRMED', confirmedAt: new Date() } });
      if (u.count !== 1) throw badRequest('This rental can no longer be confirmed', 'BAD_STATE');
      return tx.rental.findUniqueOrThrow({ where: { id }, include });
    });
    await tell(r, r.ownerId, 'RENTAL_CONFIRMED', { name: firstName(user.name) || 'The renter', item: r.listing.title, dates: datesText(r) });
    return serialize(r, user.id);
  });

  async function close(id: string, userId: string, to: 'DECLINED' | 'CANCELLED', allowed: Rental['status'][]) {
    const u = await deps.db.rental.updateMany({ where: { id, status: { in: allowed } }, data: { status: to, closedAt: new Date(), closedBy: userId } });
    if (u.count !== 1) throw badRequest('This rental cannot be changed now', 'BAD_STATE');
    return deps.db.rental.findUniqueOrThrow({ where: { id }, include });
  }

  app.post('/rentals/:id/decline', { preHandler: requireUser }, async (req) => {
    const user = currentUser(req);
    const { id } = parse(idParams, req.params);
    const r0 = await load(id, user.id);
    if (r0.seekerId !== user.id) throw forbidden('Only the person renting can decline', 'SEEKER_ONLY');
    const r = await close(id, user.id, 'DECLINED', ['PROPOSED']);
    await tell(r, r.ownerId, 'RENTAL_DECLINED', { name: firstName(user.name) || 'The renter', item: r.listing.title });
    return serialize(r, user.id);
  });

  app.post('/rentals/:id/cancel', { preHandler: requireUser }, async (req) => {
    const user = currentUser(req);
    const { id } = parse(idParams, req.params);
    const r0 = await load(id, user.id);
    // The owner can withdraw a proposal; either side can cancel before handover.
    const allowed: Rental['status'][] = r0.ownerId === user.id ? ['PROPOSED', 'CONFIRMED'] : ['CONFIRMED'];
    const r = await close(id, user.id, 'CANCELLED', allowed);
    await tell(r, r.ownerId === user.id ? r.seekerId : r.ownerId, 'RENTAL_CANCELLED', { name: firstName(user.name) || 'They', item: r.listing.title });
    return serialize(r, user.id);
  });

  // ------------------------------------------------------------ handover and return (owner)

  const stepBody = z.object({ note: z.string().max(600).optional(), photoIds: z.array(z.uuid()).max(4).default([]) }).strict();

  async function step(id: string, userId: string, body: z.infer<typeof stepBody>, from: Rental['status'], to: Rental['status']) {
    const r0 = await load(id, userId);
    if (r0.ownerId !== userId) throw forbidden('Only the owner of the item does this', 'OWNER_ONLY');
    if (r0.status !== from) throw badRequest('This rental cannot be changed now', 'BAD_STATE');
    if (to === 'ACTIVE' && r0.startDate.getTime() - todayIst().getTime() > DAY_MS) throw badRequest('Hand over on the start date or the day before', 'TOO_EARLY');
    const note = cleanNote(body.note);
    const uploads = await claimUploads(deps, userId, body.photoIds, 'handover');
    if (uploads.some((u) => u.status === 'ATTACHED')) throw badRequest('A photo is already used', 'UPLOAD_USED');
    const keys = uploads.map((u) => u.finalKey!);
    return deps.db.$transaction(async (tx) => {
      if (body.photoIds.length) {
        const res = await tx.upload.updateMany({ where: { id: { in: body.photoIds }, status: 'READY' }, data: { status: 'ATTACHED' } });
        if (res.count !== body.photoIds.length) throw badRequest('A photo is already used', 'UPLOAD_USED');
      }
      const now = new Date();
      const data: Prisma.RentalUpdateManyMutationInput =
        to === 'ACTIVE' ? { status: 'ACTIVE', handedAt: now, handoverNote: note, handoverPhotos: keys } : { status: 'RETURNED', returnedAt: now, closedAt: now, returnNote: note, returnPhotos: keys };
      const u = await tx.rental.updateMany({ where: { id, status: from }, data });
      if (u.count !== 1) throw badRequest('This rental cannot be changed now', 'BAD_STATE');
      return tx.rental.findUniqueOrThrow({ where: { id }, include });
    });
  }

  app.post('/rentals/:id/handover', { preHandler: [requireUser, appCheck] }, async (req) => {
    const user = currentUser(req);
    const { id } = parse(idParams, req.params);
    const r = await step(id, user.id, parse(stepBody, req.body), 'CONFIRMED', 'ACTIVE');
    await tell(r, r.seekerId, 'RENTAL_HANDED', { item: r.listing.title, date: ymd(r.endDate) });
    return serialize(r, user.id);
  });

  app.post('/rentals/:id/return', { preHandler: [requireUser, appCheck] }, async (req) => {
    const user = currentUser(req);
    const { id } = parse(idParams, req.params);
    const r = await step(id, user.id, parse(stepBody, req.body), 'ACTIVE', 'RETURNED');
    await Promise.all([tell(r, r.seekerId, 'RENTAL_RETURNED', { item: r.listing.title }), tell(r, r.ownerId, 'RENTAL_RETURNED', { item: r.listing.title })]);
    return serialize(r, user.id);
  });

  // ------------------------------------------------------------ reviews

  app.post('/rentals/:id/review', { preHandler: [requireUser, appCheck] }, async (req) => {
    const user = currentUser(req);
    const { id } = parse(idParams, req.params);
    const body = parse(z.object({ rating: z.number().int().min(1).max(5), text: z.string().max(1000).optional() }).strict(), req.body);
    const r0 = await load(id, user.id);
    if (r0.status !== 'RETURNED' || !r0.returnedAt) throw badRequest('You can rate once the item is returned', 'NOT_RETURNED');
    if (Date.now() - r0.returnedAt.getTime() > REVIEW_WINDOW_DAYS * DAY_MS) throw badRequest('Ratings close 30 days after the return', 'REVIEW_CLOSED');
    const text = body.text === undefined ? null : cleanChatText(body.text).slice(0, 500) || null;
    if (text && hasMobileNumber(text)) throw badRequest(PHONE_BLOCKED_MESSAGE, 'PHONE_NOT_ALLOWED');
    const bySeeker = r0.seekerId === user.id;
    const subjectId = bySeeker ? r0.ownerId : r0.seekerId;
    try {
      await deps.db.$transaction(async (tx) => {
        await tx.review.create({ data: { rentalId: id, authorId: user.id, subjectId, bySeeker, rating: body.rating, text } });
        await tx.user.update({ where: { id: subjectId }, data: { ratingSum: { increment: body.rating }, ratingCount: { increment: 1 } } });
      });
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') throw conflict('You have already rated this rental', 'ALREADY_REVIEWED');
      throw e;
    }
    return serialize(await deps.db.rental.findUniqueOrThrow({ where: { id }, include }), user.id);
  });

  // Public: ratings people received. First name of the writer only.
  app.get('/users/:id/reviews', async (req) => {
    const { id } = parse(idParams, req.params);
    const q = parse(z.object({ cursor: z.string().max(200).optional(), limit: z.coerce.number().int().optional() }).strict(), req.query);
    const u = await deps.db.user.findUnique({ where: { id }, select: { status: true, name: true, ratingSum: true, ratingCount: true } });
    if (!u || u.status !== 'ACTIVE') throw notFound('Not found');
    const take = clampLimit(q.limit);
    const skip = decodeCursor(q.cursor);
    const rows = await deps.db.review.findMany({
      where: { subjectId: id },
      orderBy: { createdAt: 'desc' },
      skip,
      take: take + 1,
      include: { author: { select: { name: true, status: true } }, rental: { select: { listing: { select: { title: true } } } } },
    });
    return {
      firstName: firstName(u.name),
      rating: ratingOf(u),
      items: rows.slice(0, take).map((r) => ({
        id: r.id,
        rating: r.rating,
        text: r.text,
        author: r.author.status === 'ACTIVE' ? firstName(r.author.name) : '',
        asRenter: r.bySeeker,
        item: r.rental.listing.title,
        createdAt: r.createdAt.toISOString(),
      })),
      nextCursor: rows.length > take ? encodeCursor(skip + take) : null,
    };
  });

  // ------------------------------------------------------------ lists

  app.get('/rentals', { preHandler: requireUser }, async (req) => {
    const user = currentUser(req);
    const q = parse(z.object({ cursor: z.string().max(200).optional(), limit: z.coerce.number().int().optional() }).strict(), req.query);
    const take = clampLimit(q.limit);
    const skip = decodeCursor(q.cursor);
    const rows = await deps.db.rental.findMany({
      where: { OR: [{ ownerId: user.id }, { seekerId: user.id }], status: { in: ['PROPOSED', 'CONFIRMED', 'ACTIVE', 'RETURNED'] } },
      orderBy: [{ startDate: 'desc' }],
      skip,
      take: take + 1,
      include,
    });
    return { items: await Promise.all(rows.slice(0, take).map((r) => serialize(r, user.id))), nextCursor: rows.length > take ? encodeCursor(skip + take) : null };
  });

  // Booked days on an item, so people can see when it is free. Dates only, never who.
  app.get('/listings/:id/booked', async (req, reply) => {
    const { id } = parse(idParams, req.params);
    const today = todayIst();
    const rows = await deps.db.rental.findMany({
      where: { listingId: id, status: { in: OPEN }, endDate: { gte: today }, startDate: { lte: new Date(today.getTime() + BOOK_AHEAD_DAYS * DAY_MS) } },
      orderBy: { startDate: 'asc' },
      take: 50,
      select: { startDate: true, endDate: true },
    });
    reply.header('Cache-Control', 'public, max-age=60');
    return { items: rows.map((r) => ({ startDate: ymd(r.startDate), endDate: ymd(r.endDate) })) };
  });

  app.get('/rentals/:id', { preHandler: requireUser }, async (req) => {
    const user = currentUser(req);
    const { id } = parse(idParams, req.params);
    return serialize(await load(id, user.id), user.id);
  });
}

// ---------------------------------------------------------------- reminders (worker, hourly)

export async function runRentalReminders(deps: Deps, now = new Date()) {
  const today = asDate(istDay(now));
  const tomorrow = new Date(today.getTime() + DAY_MS);
  const include = { listing: { select: { title: true } }, owner: { select: { name: true } }, seeker: { select: { name: true } }, reviews: { select: { authorId: true } } } as const;
  const both = async (r: Rental & { listing: { title: string }; owner: { name: string | null }; seeker: { name: string | null } }, type: string, extra: Record<string, string> = {}) => {
    const data = { rentalId: r.id, ...(r.chatId ? { chatId: r.chatId } : {}) };
    await deps.notifier.toUser(r.seekerId, type, { item: r.listing.title, name: firstName(r.owner.name), ...extra }, data).catch(() => undefined);
    await deps.notifier.toUser(r.ownerId, type, { item: r.listing.title, name: firstName(r.seeker.name), ...extra }, data).catch(() => undefined);
  };
  const out = { start: 0, ret: 0, late: 0, review: 0, expired: 0, stale: 0 };

  // Each flag is flipped with a conditional update first, so a second worker run never sends twice.
  for (const r of await deps.db.rental.findMany({ where: { status: 'CONFIRMED', startDate: tomorrow, remindedStart: false }, include, take: 500 })) {
    if ((await deps.db.rental.updateMany({ where: { id: r.id, remindedStart: false }, data: { remindedStart: true } })).count) { await both(r, 'REMIND_START'); out.start++; }
  }
  for (const r of await deps.db.rental.findMany({ where: { status: 'ACTIVE', endDate: today, remindedEnd: false }, include, take: 500 })) {
    if ((await deps.db.rental.updateMany({ where: { id: r.id, remindedEnd: false }, data: { remindedEnd: true } })).count) { await both(r, 'REMIND_RETURN'); out.ret++; }
  }
  for (const r of await deps.db.rental.findMany({ where: { status: 'ACTIVE', endDate: { lt: today }, remindedLate: false }, include, take: 500 })) {
    if ((await deps.db.rental.updateMany({ where: { id: r.id, remindedLate: false }, data: { remindedLate: true } })).count) { await both(r, 'REMIND_LATE', { date: ymd(r.endDate) }); out.late++; }
  }
  for (const r of await deps.db.rental.findMany({ where: { status: 'RETURNED', returnedAt: { lte: new Date(now.getTime() - DAY_MS) }, remindedReview: false }, include, take: 500 })) {
    if (!(await deps.db.rental.updateMany({ where: { id: r.id, remindedReview: false }, data: { remindedReview: true } })).count) continue;
    const data = { rentalId: r.id, ...(r.chatId ? { chatId: r.chatId } : {}) };
    if (!r.reviews.some((x) => x.authorId === r.seekerId)) await deps.notifier.toUser(r.seekerId, 'REMIND_REVIEW', { name: firstName(r.owner.name) }, data).catch(() => undefined);
    if (!r.reviews.some((x) => x.authorId === r.ownerId)) await deps.notifier.toUser(r.ownerId, 'REMIND_REVIEW', { name: firstName(r.seeker.name) }, data).catch(() => undefined);
    out.review++;
  }
  // Proposals nobody answered in 3 days, or whose start date passed.
  out.expired = (await deps.db.rental.updateMany({ where: { status: 'PROPOSED', OR: [{ proposedAt: { lte: new Date(now.getTime() - 3 * DAY_MS) } }, { startDate: { lt: today } }] }, data: { status: 'EXPIRED', closedAt: now } })).count;
  // Confirmed but never handed over, 3 days after the end date: free the dates.
  out.stale = (await deps.db.rental.updateMany({ where: { status: 'CONFIRMED', endDate: { lt: new Date(today.getTime() - 3 * DAY_MS) } }, data: { status: 'CANCELLED', closedAt: now } })).count;
  return out;
}

