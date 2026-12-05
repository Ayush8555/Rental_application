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
import { withLock } from '../lib/locks.ts';
import { Prisma, type Rental, type RentalIssueKind } from '../services/db.ts';

type Tx = Prisma.TransactionClient;
import { bucketFor, claimUploads } from './uploads.ts';
import { removeQuietly } from '../services/storage.ts';
import { cleanChatText, PHONE_BLOCKED_MESSAGE } from './chat.ts';
import { ratingOf } from './serializers.ts';
import { AGREEMENT_TERMS, AGREEMENT_VERSION } from './rental-agreement.ts';
import { agreementPdf, fmtDay, fmtStamp, receiptPdf, type CompanyInfo } from '../services/documents.ts';
import { getSetting } from '../services/settings.ts';
import { hmac, safeEqual, sha256 } from '../lib/crypto.ts';
import { shortCode } from '../lib/ids.ts';
import { formatInr, paiseToUpiAmount } from '../lib/money.ts';

// Rentals agreed inside a chat (owner proposes, seeker confirms), handover
// and return with photos, then ratings both ways. Quickett never holds the
// money; the amounts are what the two people agreed, kept so nobody forgets.

export const MAX_DAYS = 90;
export const BOOK_AHEAD_DAYS = 180;
const REVIEW_WINDOW_DAYS = 30;
export const OPEN: Rental['status'][] = ['CONFIRMED', 'ACTIVE'];
// The seeker can say "all good" or "problem" for 48 hours after handover.
export const CHECK_WINDOW_MS = 48 * 3600 * 1000;
export const ISSUE_WINDOW_DAYS = 30;
export const MIN_HANDOVER_PHOTOS = 2;
export const LATE_DAYS = [1, 3, 7];
export const PHOTO_KEEP_DAYS = 90;
/** Hour of the day in India (UTC+5:30). */
export const istHour = (d: Date) => new Date(d.getTime() + 330 * 60_000).getUTCHours();

/** Which problems this person can report on this rental right now. */
export function issueKinds(r: Rental & { issues: Array<{ kind: RentalIssueKind; raisedById: string }> }, me: 'owner' | 'seeker', viewerId: string, now = Date.now()): RentalIssueKind[] {
  const today = todayIst().getTime();
  const recent = (d: Date | null) => !!d && now - d.getTime() < ISSUE_WINDOW_DAYS * DAY_MS;
  const out: RentalIssueKind[] = [];
  if (me === 'owner') {
    if (r.status === 'ACTIVE' && r.endDate.getTime() < today) out.push('NOT_RETURNED');
    if (r.status === 'RETURNED' && recent(r.returnedAt)) out.push('DAMAGE');
  } else {
    if ((r.status === 'ACTIVE' || r.status === 'RETURNED') && recent(r.handedAt)) out.push('NOT_AS_SHOWN');
    if (r.status === 'RETURNED' && r.depositPaise > 0 && recent(r.returnedAt)) out.push('DEPOSIT_NOT_RETURNED');
  }
  return out.filter((k) => !r.issues.some((i) => i.kind === k && i.raisedById === viewerId));
}

/** Fingerprint of what was agreed, printed on the PDF so a changed copy can be spotted. */
export const agreementHash = (version: string, data: unknown, at: Date) => sha256(JSON.stringify({ version, data, terms: AGREEMENT_TERMS[version], at: at.toISOString() }));

export const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use a date like 2026-12-24');
export const asDate = (d: string) => new Date(`${d}T00:00:00.000Z`);
export const ymd = (d: Date) => d.toISOString().slice(0, 10);
/** Date for people to read in notices and errors, e.g. "4 Dec". Rental dates are stored as UTC midnight. */
export const dayText = (d: Date) => d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' });
export const todayIst = () => asDate(istDay());
const firstName = (n: string | null) => n?.trim().split(/\s+/)[0] ?? '';
const idParams = z.object({ id: z.uuid() }).strict();

/** Short booking reference printed on the agreement and in the UPI note. */
export const bookingRef = (id: string) => `QK-${id.replace(/-/g, '').slice(0, 8).toUpperCase()}`;
export const newReceiptNo = (at: Date) => `QKR-${istDay(at).slice(2, 7).replace('-', '')}-${shortCode(6)}`;
/** Paying opens on the same day handover does: the start date or the day before. */
export const payOpensOn = (r: Pick<Rental, 'startDate'>) => new Date(r.startDate.getTime() - DAY_MS);
const PAYABLE: Rental['status'][] = ['CONFIRMED', 'ACTIVE', 'RETURNED'];
const PAY_AFTER_RETURN_DAYS = 30;
export const DOC_LINK_SEC = 10 * 60;
type DocKind = 'agreement' | 'receipt';

interface AgreementData {
  lister: { name: string; city: string | null };
  renter: { name: string; city: string | null };
  item: string;
  startDate: string;
  endDate: string;
  days: number;
  rentPaise: number;
  depositPaise: number;
  pickupNote: string | null;
}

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
  if (clash) throw conflict(`Already booked from ${dayText(clash.startDate)} to ${dayText(clash.endDate)}`, 'DATES_TAKEN');
  const closed = await tx.listingBlock.findFirst({ where: { listingId, startDate: { lte: end }, endDate: { gte: start } }, select: { startDate: true, endDate: true } });
  if (closed) throw conflict(`The owner has closed ${dayText(closed.startDate)} to ${dayText(closed.endDate)} for this item`, 'DATES_BLOCKED');
}

/** Most closed-day ranges one item can have ahead at once. */
export const MAX_BLOCKS = 30;
// Pickup pin must be inside India (rough box), like every other location we take.
const pickupBody = z
  .object({
    text: z.string().min(1).max(400),
    lat: z.number().min(6).max(37.6).optional(),
    lng: z.number().min(68).max(97.5).optional(),
  })
  .strict()
  .refine((b) => (b.lat === undefined) === (b.lng === undefined), { message: 'Send both lat and lng, or neither' });
/** Wipes the pickup point; used whenever a rental stops being open. */
export const NO_PICKUP = { pickupText: null, pickupLat: null, pickupLng: null, pickupSetAt: null } as const;

/** Lock key shared by a block between two people and a pickup change between them. */
export const pairLockKey = (a: string, b: string) => `pair:${[a, b].sort().join(':')}`;

export interface CancelledRental {
  rentalId: string;
  chatId: string | null;
  /** The person to tell: the one who did not cause it. */
  notify: string;
  item: string;
}

/**
 * Ends the rentals of `userId` (only those with `otherId` when given) that can
 * no longer go ahead, inside the caller's transaction: PROPOSED and CONFIRMED
 * are cancelled (dates freed, pickup point wiped); ACTIVE ones (the item is
 * already handed over) run to their return but lose the pickup point.
 * Used by account deletion, blocking a person and an admin block.
 */
export async function closeRentalsInTx(tx: Prisma.TransactionClient, userId: string, otherId: string | null, closedBy: string): Promise<CancelledRental[]> {
  const pair: Prisma.RentalWhereInput = otherId
    ? { OR: [{ ownerId: userId, seekerId: otherId }, { ownerId: otherId, seekerId: userId }] }
    : { OR: [{ ownerId: userId }, { seekerId: userId }] };
  const open = await tx.rental.findMany({
    where: { ...pair, status: { in: ['PROPOSED', 'CONFIRMED'] } },
    select: { id: true, ownerId: true, seekerId: true, chatId: true, listing: { select: { title: true } } },
  });
  if (open.length) {
    await tx.rental.updateMany({
      where: { id: { in: open.map((r) => r.id) }, status: { in: ['PROPOSED', 'CONFIRMED'] } },
      data: { status: 'CANCELLED', closedAt: new Date(), closedBy, ...NO_PICKUP },
    });
  }
  await tx.rental.updateMany({ where: { ...pair, status: 'ACTIVE' }, data: NO_PICKUP });
  return open.map((r) => ({ rentalId: r.id, chatId: r.chatId, notify: r.ownerId === userId ? r.seekerId : r.ownerId, item: r.listing.title }));
}

/** Tells the other person their rental was cancelled. No name or number of who caused it. */
export async function tellRentalsCancelled(deps: Deps, list: CancelledRental[]) {
  for (const r of list) {
    await deps.notifier
      .toUser(r.notify, 'RENTAL_CANCELLED', { name: 'The other person', item: r.item }, { rentalId: r.rentalId, ...(r.chatId ? { chatId: r.chatId } : {}) })
      .catch(() => undefined);
  }
}

export default async function rentalRoutes(app: FastifyInstance, deps: Deps) {
  const appCheck = makeAppCheckGuard(deps);
  const hub = deps.chatHub;

  const photoUrls = (keys: string[]) => Promise.all(keys.map((k) => deps.storage.signGet('private', k, 3600)));

  async function serialize(
    r: Loaded,
    viewerId: string,
  ) {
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
      // The seeker's own check after handover.
      seekerCheck: r.seekerCheck,
      seekerCheckAt: r.seekerCheckAt?.toISOString() ?? null,
      seekerNote: r.seekerNote,
      seekerPhotos: await photoUrls(r.seekerPhotos),
      returnCondition: r.returnCondition,
      depositReturned: r.depositReturned,
      photosRemoved: !!r.photosPurgedAt,
      issues: r.issues.map((i) => ({
        id: i.id,
        kind: i.kind,
        mine: i.raisedById === viewerId,
        status: i.status,
        adminNote: i.status === 'RESOLVED' ? i.adminNote : null,
        createdAt: i.createdAt.toISOString(),
      })),
      agreement: r.agreedAt ? { version: r.agreementVersion, agreedAt: r.agreedAt.toISOString() } : null,
      bookingRef: bookingRef(r.id),
      receiptNo: r.receiptNo,
      payOpensOn: ymd(payOpensOn(r)),
      // What is owed and what happened to it. Only amounts, method and the last 4 of the UPI ref.
      payments: dues(r).map((d) => {
        const p = r.payments.find((x) => x.kind === d.kind);
        return {
          kind: d.kind,
          amountPaise: d.amountPaise,
          status: p?.status ?? 'DUE',
          method: p?.method ?? null,
          utrLast4: p?.utr ? p.utr.slice(-4) : null,
          claimedAt: p?.claimedAt?.toISOString() ?? null,
          receivedAt: p?.receivedAt?.toISOString() ?? null,
        };
      }),
      // Exact pickup point: only for the two people, only while the rental is on.
      pickup: OPEN.includes(r.status) && r.pickupText ? { text: r.pickupText, lat: r.pickupLat, lng: r.pickupLng, setAt: r.pickupSetAt?.toISOString() ?? null } : null,
      myReview: mine ? { rating: mine.rating, text: mine.text } : null,
      theirReview: theirs ? { rating: theirs.rating, text: theirs.text } : null,
      can: {
        confirm: me === 'seeker' && r.status === 'PROPOSED',
        decline: me === 'seeker' && r.status === 'PROPOSED',
        cancel: (me === 'owner' && r.status === 'PROPOSED') || r.status === 'CONFIRMED',
        handover: me === 'owner' && r.status === 'CONFIRMED' && r.startDate.getTime() - todayIst().getTime() <= DAY_MS,
        markReturned: me === 'owner' && r.status === 'ACTIVE',
        setPickup: me === 'owner' && OPEN.includes(r.status),
        review: reviewOpen,
        check: me === 'seeker' && r.status === 'ACTIVE' && !r.seekerCheck && !!r.handedAt && Date.now() - r.handedAt.getTime() < CHECK_WINDOW_MS,
        report: issueKinds(r, me, viewerId),
        // Renter can pay (UPI or say cash) from pickup day; lister marks what reached them.
        pay: me === 'seeker' && canPay(r) && dues(r).some((d) => !paidOrClaimed(r, d.kind)),
        markPaid: me === 'owner' && canPay(r) && dues(r).some((d) => r.payments.find((p) => p.kind === d.kind)?.status !== 'RECEIVED'),
        agreement: !!r.agreedAt,
        receipt: !!r.receiptNo,
      },
    };
  }

  const include = {
    listing: { select: { id: true, title: true } },
    owner: { select: { name: true } },
    seeker: { select: { name: true } },
    reviews: { select: { authorId: true, rating: true, text: true } },
    issues: { select: { id: true, kind: true, raisedById: true, status: true, adminNote: true, createdAt: true }, orderBy: { createdAt: 'asc' as const } },
    payments: { select: { kind: true, method: true, status: true, amountPaise: true, utr: true, claimedAt: true, receivedAt: true } },
  } satisfies Prisma.RentalInclude;

  type Loaded = Prisma.RentalGetPayload<{ include: typeof include }>;
  /** Lines the renter owes: rent always, deposit when there is one. Amounts from the rental only. */
  function dues(r: Pick<Rental, 'rentPaise' | 'depositPaise' | 'status'> & { payments?: Array<{ kind: string }> }) {
    const out: Array<{ kind: 'RENT' | 'DEPOSIT'; amountPaise: number }> = [];
    if (r.rentPaise > 0) out.push({ kind: 'RENT', amountPaise: r.rentPaise });
    // Once the item is back the deposit is settled at return, so it is no
    // longer asked for; a deposit payment already recorded still shows.
    const depositRecorded = r.payments?.some((p) => p.kind === 'DEPOSIT') ?? false;
    if (r.depositPaise > 0 && (r.status !== 'RETURNED' || depositRecorded)) out.push({ kind: 'DEPOSIT', amountPaise: r.depositPaise });
    return out;
  }
  const paidOrClaimed = (r: Loaded, kind: 'RENT' | 'DEPOSIT') => {
    const st = r.payments.find((p) => p.kind === kind)?.status;
    return st === 'RECEIVED' || st === 'CLAIMED';
  };
  function canPay(r: Rental) {
    if (!PAYABLE.includes(r.status)) return false;
    if (todayIst() < payOpensOn(r)) return false;
    if (r.status === 'RETURNED') return !!r.returnedAt && Date.now() - r.returnedAt.getTime() < PAY_AFTER_RETURN_DAYS * DAY_MS;
    return true;
  }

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

  const datesText = (r: Rental) => `${dayText(r.startDate)} to ${dayText(r.endDate)}`;

  // ------------------------------------------------------------ agreement, payments, documents

  async function agreementData(r: Rental & { listing: { title: string } }): Promise<AgreementData> {
    const people = await deps.db.user.findMany({ where: { id: { in: [r.ownerId, r.seekerId] } }, select: { id: true, name: true, city: { select: { name: true } } } });
    const who = (id: string) => {
      const u = people.find((p) => p.id === id);
      return { name: u?.name?.trim() || 'Quickett user', city: u?.city?.name ?? null };
    };
    return {
      lister: who(r.ownerId),
      renter: who(r.seekerId),
      item: r.listing.title,
      startDate: fmtDay(r.startDate),
      endDate: fmtDay(r.endDate),
      days: rentalDays(r.startDate, r.endDate),
      rentPaise: r.rentPaise,
      depositPaise: r.depositPaise,
      pickupNote: r.note,
    };
  }

  async function company(): Promise<CompanyInfo> {
    const [c, support, grievance] = await Promise.all([getSetting(deps.db, 'company'), getSetting(deps.db, 'support'), getSetting(deps.db, 'grievance')]);
    return { legalName: c.legalName, address: c.address, supportEmail: support.email ?? grievance.email, website: new URL(deps.env.PUBLIC_WEB_URL).host };
  }

  // The words a renter reads before tapping "Agree and confirm".
  app.get('/rentals/:id/agreement', { preHandler: requireUser }, async (req) => {
    const user = currentUser(req);
    const { id } = parse(idParams, req.params);
    const r = await load(id, user.id);
    const version = r.agreementVersion ?? AGREEMENT_VERSION;
    const data = (r.agreementData as unknown as AgreementData | null) ?? (await agreementData(r));
    return {
      version,
      bookingRef: bookingRef(r.id),
      agreedAt: r.agreedAt?.toISOString() ?? null,
      // Names as they will be printed; both people are already talking in this chat.
      lister: data.lister,
      renter: data.renter,
      item: data.item,
      startDate: data.startDate,
      endDate: data.endDate,
      days: data.days,
      rentPaise: data.rentPaise,
      depositPaise: data.depositPaise,
      pickupNote: data.pickupNote,
      terms: AGREEMENT_TERMS[version] ?? [],
    };
  });

  // Where to pay: the lister's UPI (from pickup day) and what is due. Renter only.
  app.get('/rentals/:id/pay', { preHandler: requireUser }, async (req) => {
    const user = currentUser(req);
    const { id } = parse(idParams, req.params);
    const r = await load(id, user.id);
    if (r.seekerId !== user.id) throw forbidden('Only the person renting pays', 'SEEKER_ONLY');
    const open = canPay(r);
    const owner = await deps.db.user.findUniqueOrThrow({ where: { id: r.ownerId }, select: { payoutUpi: true, payoutName: true, name: true } });
    const ref = bookingRef(r.id);
    const lines = dues(r).map((d) => {
      const p = r.payments.find((x) => x.kind === d.kind);
      const note = `${ref} ${d.kind === 'RENT' ? 'rent' : 'deposit'}`;
      const upiLink = open && owner.payoutUpi
        ? `upi://pay?${new URLSearchParams({ pa: owner.payoutUpi, pn: owner.payoutName ?? firstName(owner.name), am: paiseToUpiAmount(d.amountPaise), cu: 'INR', tn: note }).toString().replace(/\+/g, '%20')}`
        : null;
      return { kind: d.kind, amountPaise: d.amountPaise, status: p?.status ?? 'DUE', method: p?.method ?? null, upiLink };
    });
    return {
      open,
      opensOn: ymd(payOpensOn(r)),
      reference: ref,
      listerName: firstName(owner.name),
      // The UPI ID is only shown once paying is open, to this renter.
      upi: open && owner.payoutUpi ? { id: owner.payoutUpi, name: owner.payoutName ?? firstName(owner.name) } : null,
      lines,
    };
  });

  const kindParams = z.object({ id: z.uuid(), kind: z.enum(['rent', 'deposit']) }).strict();
  const KIND = { rent: 'RENT', deposit: 'DEPOSIT' } as const;
  const kindText = (k: 'RENT' | 'DEPOSIT') => (k === 'RENT' ? 'rent' : 'deposit');

  // Renter: "I paid by UPI" (optionally with the 12-digit UPI reference).
  app.post('/rentals/:id/payments/:kind/paid', { preHandler: [requireUser, appCheck] }, async (req) => {
    const user = currentUser(req);
    const { id, kind: k } = parse(kindParams, req.params);
    const body = parse(z.object({ utr: z.string().regex(/^\d{12}$/, 'The UPI reference has 12 digits').optional() }).strict(), req.body ?? {});
    await enforceLimit(deps, 'rental-pay', user.id, 20, 3600);
    const r0 = await load(id, user.id);
    if (r0.seekerId !== user.id) throw forbidden('Only the person renting pays', 'SEEKER_ONLY');
    if (!canPay(r0)) throw badRequest(`You can pay from ${dayText(payOpensOn(r0))}, when you pick up the item`, 'PAY_NOT_OPEN');
    const kind = KIND[k];
    const due = dues(r0).find((d) => d.kind === kind);
    if (!due) throw badRequest('Nothing to pay for this', 'NOTHING_DUE');
    const owner = await deps.db.user.findUniqueOrThrow({ where: { id: r0.ownerId }, select: { payoutUpi: true } });
    if (!owner.payoutUpi) throw badRequest('This lister takes cash only. Pay at pickup.', 'NO_UPI');
    const now = new Date();
    let r;
    try {
      r = await deps.db.$transaction(async (tx) => {
        const existing = await tx.rentalPayment.findUnique({ where: { rentalId_kind: { rentalId: id, kind } } });
        if (existing?.status === 'RECEIVED') throw conflict('This is already marked as received', 'ALREADY_PAID');
        if (existing) {
          const u = await tx.rentalPayment.updateMany({
            where: { id: existing.id, status: { not: 'RECEIVED' } },
            data: { method: 'UPI', status: 'CLAIMED', amountPaise: due.amountPaise, utr: body.utr ?? null, claimedAt: now, receivedAt: null },
          });
          if (u.count !== 1) throw conflict('This is already marked as received', 'ALREADY_PAID');
        } else {
          await tx.rentalPayment.create({ data: { rentalId: id, kind, method: 'UPI', status: 'CLAIMED', amountPaise: due.amountPaise, utr: body.utr ?? null, claimedAt: now } });
        }
        return tx.rental.findUniqueOrThrow({ where: { id }, include });
      });
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') throw conflict('You already told the lister about this payment', 'ALREADY_CLAIMED');
      throw e;
    }
    await tell(r, r.ownerId, 'PAYMENT_CLAIMED', { name: firstName(user.name) || 'The renter', amount: formatInr(due.amountPaise), what: kindText(kind), item: r.listing.title });
    return serialize(r, user.id);
  });

  // Lister: the money reached me (UPI the renter said they sent, or cash in hand).
  app.post('/rentals/:id/payments/:kind/received', { preHandler: [requireUser, appCheck] }, async (req) => {
    const user = currentUser(req);
    const { id, kind: k } = parse(kindParams, req.params);
    const body = parse(z.object({ method: z.enum(['UPI', 'CASH']) }).strict(), req.body);
    await enforceLimit(deps, 'rental-pay', user.id, 20, 3600);
    const r0 = await load(id, user.id);
    if (r0.ownerId !== user.id) throw forbidden('Only the owner of the item does this', 'OWNER_ONLY');
    if (!canPay(r0)) throw badRequest(`Payments open on ${dayText(payOpensOn(r0))}`, 'PAY_NOT_OPEN');
    const kind = KIND[k];
    const due = dues(r0).find((d) => d.kind === kind);
    if (!due) throw badRequest('Nothing to pay for this', 'NOTHING_DUE');
    const now = new Date();
    let r;
    try {
      r = await deps.db.$transaction(async (tx) => {
        const existing = await tx.rentalPayment.findUnique({ where: { rentalId_kind: { rentalId: id, kind } } });
        if (existing?.status === 'RECEIVED') throw conflict('This is already marked as received', 'ALREADY_PAID');
        // A UPI claim keeps its reference; cash replaces it.
        const keepUtr = body.method === 'UPI' && existing?.method === 'UPI' ? existing.utr : null;
        if (existing) {
          // Only flips a row that is not received yet, so a double tap cannot confirm twice.
          const u = await tx.rentalPayment.updateMany({
            where: { id: existing.id, status: { not: 'RECEIVED' } },
            data: { method: body.method, status: 'RECEIVED', amountPaise: due.amountPaise, utr: keepUtr, receivedAt: now },
          });
          if (u.count !== 1) throw conflict('This is already marked as received', 'ALREADY_PAID');
        } else {
          await tx.rentalPayment.create({ data: { rentalId: id, kind, method: body.method, status: 'RECEIVED', amountPaise: due.amountPaise, receivedAt: now } });
        }
        if (kind === 'RENT') await tx.rental.updateMany({ where: { id, receiptNo: null }, data: { receiptNo: newReceiptNo(now) } });
        return tx.rental.findUniqueOrThrow({ where: { id }, include });
      });
    } catch (e) {
      // Two taps at once: the second one sees the first.
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') throw conflict('This is already marked as received', 'ALREADY_PAID');
      throw e;
    }
    await tell(r, r.seekerId, kind === 'RENT' ? 'RENT_RECEIVED' : 'DEPOSIT_RECEIVED', { name: firstName(r.owner.name), amount: formatInr(due.amountPaise), item: r.listing.title });
    return serialize(r, user.id);
  });

  // Lister: the UPI payment the renter mentioned has not arrived.
  app.post('/rentals/:id/payments/:kind/not-received', { preHandler: [requireUser, appCheck] }, async (req) => {
    const user = currentUser(req);
    const { id, kind: k } = parse(kindParams, req.params);
    parse(z.object({}).strict(), req.body ?? {});
    await enforceLimit(deps, 'rental-pay', user.id, 20, 3600);
    const r0 = await load(id, user.id);
    if (r0.ownerId !== user.id) throw forbidden('Only the owner of the item does this', 'OWNER_ONLY');
    const kind = KIND[k];
    const u = await deps.db.rentalPayment.updateMany({ where: { rentalId: id, kind, status: 'CLAIMED' }, data: { status: 'NOT_RECEIVED' } });
    if (u.count !== 1) throw badRequest('There is no payment waiting for you to check', 'BAD_STATE');
    const r = await deps.db.rental.findUniqueOrThrow({ where: { id }, include });
    await tell(r, r.seekerId, 'PAYMENT_NOT_RECEIVED', { name: firstName(r.owner.name), what: kindText(kind), item: r.listing.title });
    return serialize(r, user.id);
  });

  // A 10-minute link to the PDF, for this person only. The app opens or shares the file.
  const docParams = z.object({ id: z.uuid(), doc: z.enum(['agreement', 'receipt']) }).strict();
  const signDoc = (payload: string) => hmac(deps.env.URL_SIGNING_SECRET, `rental-doc\n${payload}`);

  app.post('/rentals/:id/documents/:doc/link', { preHandler: requireUser }, async (req) => {
    const user = currentUser(req);
    const { id, doc } = parse(docParams, req.params);
    parse(z.object({}).strict(), req.body ?? {});
    await enforceLimit(deps, 'rental-doc', user.id, 60, 3600);
    const r = await load(id, user.id);
    docReady(r, doc);
    const exp = Math.floor(Date.now() / 1000) + DOC_LINK_SEC;
    const payload = Buffer.from(`${r.id}.${doc}.${user.id}.${exp}`).toString('base64url');
    const ref = doc === 'receipt' ? r.receiptNo! : bookingRef(r.id);
    return {
      url: `${deps.env.APP_BASE_URL}/docs/${payload}.${signDoc(payload)}`,
      fileName: `Quickett-${doc === 'receipt' ? 'receipt' : 'agreement'}-${ref}.pdf`,
      expiresAt: new Date(exp * 1000).toISOString(),
    };
  });

  function docReady(r: Loaded, doc: DocKind) {
    if (doc === 'agreement' && (!r.agreedAt || !r.agreementData)) throw notFound('The agreement is made when the renter confirms', 'NO_DOCUMENT');
    if (doc === 'receipt' && !r.receiptNo) throw notFound('The receipt is made when the lister confirms the rent', 'NO_DOCUMENT');
  }

  app.get('/docs/:token', async (req, reply) => {
    const { token } = parse(z.object({ token: z.string().regex(/^[A-Za-z0-9_-]{20,300}\.[A-Za-z0-9_-]{43}$/) }).strict(), req.params);
    const [payload, sig] = token.split('.') as [string, string];
    if (!safeEqual(sig, signDoc(payload))) throw notFound('This link has expired', 'LINK_EXPIRED');
    const [rentalId, doc, userId, expRaw] = Buffer.from(payload, 'base64url').toString().split('.');
    if (!rentalId || !userId || (doc !== 'agreement' && doc !== 'receipt') || Number(expRaw) * 1000 < Date.now()) throw notFound('This link has expired', 'LINK_EXPIRED');
    const who = await deps.db.user.findUnique({ where: { id: userId }, select: { status: true } });
    if (who?.status !== 'ACTIVE') throw notFound('This link has expired', 'LINK_EXPIRED');
    const r = await load(rentalId, userId);
    docReady(r, doc);
    const pdf = doc === 'agreement' ? await buildAgreement(r) : await buildReceipt(r);
    const ref = doc === 'receipt' ? r.receiptNo! : bookingRef(r.id);
    reply
      .header('Content-Type', 'application/pdf')
      .header('Content-Disposition', `inline; filename="Quickett-${doc}-${ref}.pdf"`)
      .header('Cache-Control', 'private, no-store')
      .header('X-Robots-Tag', 'noindex');
    return reply.send(pdf);
  });

  async function buildAgreement(r: Loaded) {
    const data = r.agreementData as unknown as AgreementData;
    return agreementPdf({
      version: r.agreementVersion!,
      bookingRef: bookingRef(r.id),
      agreedAt: r.agreedAt!,
      hash: r.agreementHash ?? '',
      ...data,
      terms: AGREEMENT_TERMS[r.agreementVersion!] ?? [],
      handover: r.handedAt ? { at: fmtStamp(r.handedAt), photos: r.handoverPhotos.length } : null,
      company: await company(),
    });
  }

  async function buildReceipt(r: Loaded) {
    const data = (r.agreementData as unknown as AgreementData | null) ?? (await agreementData(r));
    const got = r.payments.filter((p) => p.status === 'RECEIVED').sort((a, b) => (a.kind === 'RENT' ? -1 : b.kind === 'RENT' ? 1 : 0));
    const method = (p: (typeof got)[number]) => (p.method === 'CASH' ? 'Cash' : p.utr ? `UPI · ref ending ${p.utr.slice(-4)}` : 'UPI');
    const rent = got.find((p) => p.kind === 'RENT');
    const deposit = got.find((p) => p.kind === 'DEPOSIT');
    const depositNote = !deposit
      ? null
      : r.depositReturned === true
        ? `The ${formatInr(deposit.amountPaise)} deposit was given back when the item was returned.`
        : r.depositReturned === false
          ? `The ${formatInr(deposit.amountPaise)} deposit has not been given back yet. See the rental in the app.`
          : `The ${formatInr(deposit.amountPaise)} deposit is refundable: the lister gives it back when the item returns in the same condition.`;
    return receiptPdf({
      receiptNo: r.receiptNo!,
      bookingRef: bookingRef(r.id),
      issuedAt: fmtStamp(rent?.receivedAt ?? new Date()),
      lister: data.lister,
      renter: data.renter,
      item: data.item,
      startDate: data.startDate,
      endDate: data.endDate,
      days: data.days,
      lines: got.map((p) => ({
        label: p.kind === 'RENT' ? 'Rent' : 'Security deposit (refundable)',
        sub: p.kind === 'RENT' ? `${data.days} ${data.days === 1 ? 'day' : 'days'} · ${data.startDate} to ${data.endDate}` : 'Given back on return if the item is fine',
        amountPaise: p.amountPaise,
        method: method(p),
        when: p.receivedAt ? `Received ${fmtStamp(p.receivedAt)}` : '',
      })),
      pending: r.depositPaise > 0 && !deposit && r.status !== 'RETURNED' ? [{ label: 'Security deposit (refundable)', amountPaise: r.depositPaise }] : [],
      paidOn: fmtDay(new Date(Math.max(...got.map((p) => (p.receivedAt ?? new Date()).getTime())) + 330 * 60_000)),
      methods: [...new Set(got.map((p) => (p.method === 'CASH' ? 'cash' : 'UPI')))].join(' and ').replace(/^c/, 'C'),
      confirmedBy: data.lister.name.trim().split(/\s+/)[0] || 'The lister',
      totalPaise: got.reduce((n, p) => n + p.amountPaise, 0),
      depositNote,
      company: await company(),
    });
  }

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
      await tx.rental.updateMany({ where: { chatId: id, status: 'PROPOSED' }, data: { status: 'CANCELLED', closedAt: new Date(), closedBy: user.id, ...NO_PICKUP } });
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
    await enforceLimit(deps, 'rental-answer', user.id, 60, 3600);
    // The renter must have read and accepted the current rental agreement.
    const body = parse(z.object({ agree: z.literal(true), agreementVersion: z.string().max(20) }).strict(), req.body ?? {});
    if (body.agreementVersion !== AGREEMENT_VERSION) throw badRequest('The rental agreement was updated. Please read it again.', 'AGREEMENT_CHANGED');
    const r0 = await load(id, user.id);
    if (r0.seekerId !== user.id) throw forbidden('Only the person renting can confirm', 'SEEKER_ONLY');
    if (r0.status !== 'PROPOSED') throw badRequest('This rental can no longer be confirmed', 'BAD_STATE');
    if (r0.startDate < todayIst()) throw badRequest('These dates have passed. Ask for new dates.', 'BAD_DATES');
    await notBlocked(r0.ownerId, r0.seekerId);
    const data = await agreementData(r0);
    const now = new Date();
    const r = await deps.db.$transaction(async (tx) => {
      await lockAndCheck(tx, r0.listingId, r0.startDate, r0.endDate, r0.id);
      const u = await tx.rental.updateMany({
        where: { id, status: 'PROPOSED' },
        data: {
          status: 'CONFIRMED',
          confirmedAt: now,
          agreementVersion: AGREEMENT_VERSION,
          agreedAt: now,
          agreedIp: req.ip,
          agreementData: data as unknown as Prisma.InputJsonValue,
          agreementHash: agreementHash(AGREEMENT_VERSION, data, now),
        },
      });
      if (u.count !== 1) throw badRequest('This rental can no longer be confirmed', 'BAD_STATE');
      return tx.rental.findUniqueOrThrow({ where: { id }, include });
    });
    await tell(r, r.ownerId, 'RENTAL_CONFIRMED', { name: firstName(user.name) || 'The renter', item: r.listing.title, dates: datesText(r) });
    return serialize(r, user.id);
  });

  async function close(id: string, userId: string, to: 'DECLINED' | 'CANCELLED', allowed: Rental['status'][]) {
    const u = await deps.db.rental.updateMany({ where: { id, status: { in: allowed } }, data: { status: to, closedAt: new Date(), closedBy: userId, ...NO_PICKUP } });
    if (u.count !== 1) throw badRequest('This rental cannot be changed now', 'BAD_STATE');
    return deps.db.rental.findUniqueOrThrow({ where: { id }, include });
  }

  app.post('/rentals/:id/decline', { preHandler: requireUser }, async (req) => {
    const user = currentUser(req);
    const { id } = parse(idParams, req.params);
    await enforceLimit(deps, 'rental-answer', user.id, 60, 3600);
    const r0 = await load(id, user.id);
    if (r0.seekerId !== user.id) throw forbidden('Only the person renting can decline', 'SEEKER_ONLY');
    const r = await close(id, user.id, 'DECLINED', ['PROPOSED']);
    await tell(r, r.ownerId, 'RENTAL_DECLINED', { name: firstName(user.name) || 'The renter', item: r.listing.title });
    return serialize(r, user.id);
  });

  app.post('/rentals/:id/cancel', { preHandler: requireUser }, async (req) => {
    const user = currentUser(req);
    const { id } = parse(idParams, req.params);
    await enforceLimit(deps, 'rental-answer', user.id, 60, 3600);
    const r0 = await load(id, user.id);
    // The owner can withdraw a proposal; either side can cancel before handover.
    const allowed: Rental['status'][] = r0.ownerId === user.id ? ['PROPOSED', 'CONFIRMED'] : ['CONFIRMED'];
    const r = await close(id, user.id, 'CANCELLED', allowed);
    await tell(r, r.ownerId === user.id ? r.seekerId : r.ownerId, 'RENTAL_CANCELLED', { name: firstName(user.name) || 'They', item: r.listing.title });
    return serialize(r, user.id);
  });

  // ------------------------------------------------------------ handover and return (owner)

  const handoverBody = z
    .object({
      note: z.string().max(600).optional(),
      // At least two photos of the item as it leaves the owner (proof of condition).
      photoIds: z.array(z.uuid()).min(MIN_HANDOVER_PHOTOS, `Add at least ${MIN_HANDOVER_PHOTOS} photos of the item`).max(4),
    })
    .strict();
  const returnBody = z
    .object({
      note: z.string().max(600).optional(),
      photoIds: z.array(z.uuid()).max(4).default([]),
      condition: z.enum(['OK', 'DAMAGE', 'MISSING']),
      depositReturned: z.boolean().optional(),
    })
    .strict();

  /** Marks uploads as used; every id must be this user's READY handover photo. */
  async function attachPhotos(tx: Tx, userId: string, ids: string[]) {
    if (!ids.length) return [];
    const uploads = await claimUploads(deps, userId, ids, 'handover');
    if (uploads.some((u) => u.status === 'ATTACHED')) throw badRequest('A photo is already used', 'UPLOAD_USED');
    const res = await tx.upload.updateMany({ where: { id: { in: ids }, userId, status: 'READY' }, data: { status: 'ATTACHED' } });
    if (res.count !== ids.length) throw badRequest('A photo is already used', 'UPLOAD_USED');
    return uploads.map((u) => u.finalKey!);
  }

  async function ownerStep(id: string, userId: string, from: Rental['status']) {
    const r0 = await load(id, userId);
    if (r0.ownerId !== userId) throw forbidden('Only the owner of the item does this', 'OWNER_ONLY');
    if (r0.status !== from) throw badRequest('This rental cannot be changed now', 'BAD_STATE');
    return r0;
  }

  app.post('/rentals/:id/handover', { preHandler: [requireUser, appCheck] }, async (req) => {
    const user = currentUser(req);
    const { id } = parse(idParams, req.params);
    const body = parse(handoverBody, req.body);
    await enforceLimit(deps, 'rental-step', user.id, 60, 3600);
    const r0 = await ownerStep(id, user.id, 'CONFIRMED');
    if (r0.startDate.getTime() - todayIst().getTime() > DAY_MS) throw badRequest('Hand over on the start date or the day before', 'TOO_EARLY');
    const note = cleanNote(body.note);
    const r = await deps.db.$transaction(async (tx) => {
      const keys = await attachPhotos(tx, user.id, body.photoIds);
      const u = await tx.rental.updateMany({ where: { id, status: 'CONFIRMED' }, data: { status: 'ACTIVE', handedAt: new Date(), handoverNote: note, handoverPhotos: keys } });
      if (u.count !== 1) throw badRequest('This rental cannot be changed now', 'BAD_STATE');
      return tx.rental.findUniqueOrThrow({ where: { id }, include });
    });
    await tell(r, r.seekerId, 'RENTAL_HANDED', { item: r.listing.title, date: dayText(r.endDate) });
    return serialize(r, user.id);
  });

  app.post('/rentals/:id/return', { preHandler: [requireUser, appCheck] }, async (req) => {
    const user = currentUser(req);
    const { id } = parse(idParams, req.params);
    const body = parse(returnBody, req.body);
    await enforceLimit(deps, 'rental-step', user.id, 60, 3600);
    const r0 = await ownerStep(id, user.id, 'ACTIVE');
    const note = cleanNote(body.note);
    if (body.condition !== 'OK' && body.photoIds.length < 1) throw badRequest('Add a photo of the damage or what is missing', 'PHOTO_NEEDED');
    if (body.condition !== 'OK' && !note) throw badRequest('Say what is damaged or missing', 'NOTE_NEEDED');
    if (r0.depositPaise > 0 && body.depositReturned === undefined) throw badRequest('Say whether you gave the deposit back', 'DEPOSIT_ANSWER_NEEDED');
    const r = await deps.db.$transaction(async (tx) => {
      const keys = await attachPhotos(tx, user.id, body.photoIds);
      const now = new Date();
      const u = await tx.rental.updateMany({
        where: { id, status: 'ACTIVE' },
        data: {
          status: 'RETURNED',
          returnedAt: now,
          closedAt: now,
          returnNote: note,
          returnPhotos: keys,
          returnCondition: body.condition,
          depositReturned: r0.depositPaise > 0 ? body.depositReturned! : null,
          ...NO_PICKUP,
        },
      });
      if (u.count !== 1) throw badRequest('This rental cannot be changed now', 'BAD_STATE');
      // Damage or missing parts go straight to the team with the return photos.
      if (body.condition !== 'OK') {
        await tx.rentalIssue.create({ data: { rentalId: id, raisedById: user.id, kind: 'DAMAGE', note: note!, photos: keys } });
      }
      return tx.rental.findUniqueOrThrow({ where: { id }, include });
    });
    await Promise.all([tell(r, r.seekerId, 'RENTAL_RETURNED', { item: r.listing.title }), tell(r, r.ownerId, 'RENTAL_RETURNED', { item: r.listing.title })]);
    if (body.condition !== 'OK') await tell(r, r.seekerId, 'RENTAL_ISSUE_RAISED', { item: r.listing.title, name: firstName(r.owner.name) });
    return serialize(r, user.id);
  });

  // ------------------------------------------------------------ seeker's check after handover

  app.post('/rentals/:id/received', { preHandler: [requireUser, appCheck] }, async (req) => {
    const user = currentUser(req);
    const { id } = parse(idParams, req.params);
    const body = parse(z.object({ ok: z.boolean(), note: z.string().max(600).optional(), photoIds: z.array(z.uuid()).max(4).default([]) }).strict(), req.body);
    await enforceLimit(deps, 'rental-step', user.id, 60, 3600);
    const r0 = await load(id, user.id);
    if (r0.seekerId !== user.id) throw forbidden('Only the person renting does this', 'SEEKER_ONLY');
    if (r0.status !== 'ACTIVE' || !r0.handedAt) throw badRequest('This rental cannot be changed now', 'BAD_STATE');
    if (r0.seekerCheck) throw conflict('You have already answered', 'ALREADY_CHECKED');
    if (Date.now() - r0.handedAt.getTime() > CHECK_WINDOW_MS) throw badRequest('This check closes 48 hours after handover. Use "Report a problem".', 'CHECK_CLOSED');
    const note = cleanNote(body.note);
    if (!body.ok && body.photoIds.length < 1) throw badRequest('Add a photo that shows the problem', 'PHOTO_NEEDED');
    if (!body.ok && !note) throw badRequest('Say what is wrong', 'NOTE_NEEDED');
    const r = await deps.db.$transaction(async (tx) => {
      const keys = await attachPhotos(tx, user.id, body.photoIds);
      const u = await tx.rental.updateMany({
        where: { id, status: 'ACTIVE', seekerCheck: null },
        data: { seekerCheck: body.ok ? 'OK' : 'PROBLEM', seekerCheckAt: new Date(), seekerNote: note, seekerPhotos: keys },
      });
      if (u.count !== 1) throw conflict('You have already answered', 'ALREADY_CHECKED');
      if (!body.ok) await tx.rentalIssue.create({ data: { rentalId: id, raisedById: user.id, kind: 'NOT_AS_SHOWN', note: note!, photos: keys } });
      return tx.rental.findUniqueOrThrow({ where: { id }, include });
    });
    if (!body.ok) await tell(r, r.ownerId, 'RENTAL_CHECK_PROBLEM', { item: r.listing.title, name: firstName(r.seeker.name) });
    return serialize(r, user.id);
  });

  // ------------------------------------------------------------ report a problem (goes to the team)

  app.post('/rentals/:id/issue', { preHandler: [requireUser, appCheck] }, async (req) => {
    const user = currentUser(req);
    const { id } = parse(idParams, req.params);
    const body = parse(
      z
        .object({
          kind: z.enum(['DAMAGE', 'NOT_RETURNED', 'NOT_AS_SHOWN', 'DEPOSIT_NOT_RETURNED']),
          note: z.string().trim().min(10, 'Tell us a little more (10+ letters)').max(600),
          photoIds: z.array(z.uuid()).max(4).default([]),
        })
        .strict(),
      req.body,
    );
    await enforceLimit(deps, 'rental-issue', user.id, 5, 86400, 'You can report 5 problems a day.');
    const r0 = await load(id, user.id);
    const me = r0.ownerId === user.id ? 'owner' : 'seeker';
    if (!issueKinds(r0, me, user.id).includes(body.kind)) {
      if (r0.issues.some((i) => i.kind === body.kind && i.raisedById === user.id)) throw conflict('You have already reported this', 'ISSUE_EXISTS');
      throw badRequest('You cannot report this on this rental now', 'ISSUE_NOT_ALLOWED');
    }
    if (body.kind === 'DAMAGE' && body.photoIds.length < 1) throw badRequest('Add a photo of the damage', 'PHOTO_NEEDED');
    const note = cleanNote(body.note)!;
    let r;
    try {
      r = await deps.db.$transaction(async (tx) => {
        const keys = await attachPhotos(tx, user.id, body.photoIds);
        await tx.rentalIssue.create({ data: { rentalId: id, raisedById: user.id, kind: body.kind, note, photos: keys } });
        return tx.rental.findUniqueOrThrow({ where: { id }, include });
      });
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') throw conflict('You have already reported this', 'ISSUE_EXISTS');
      throw e;
    }
    const other = me === 'owner' ? r.seekerId : r.ownerId;
    await tell(r, other, 'RENTAL_ISSUE_RAISED', { item: r.listing.title, name: firstName(me === 'owner' ? r.owner.name : r.seeker.name) });
    return serialize(r, user.id);
  });

  // ------------------------------------------------------------ reviews

  app.post('/rentals/:id/review', { preHandler: [requireUser, appCheck] }, async (req) => {
    const user = currentUser(req);
    const { id } = parse(idParams, req.params);
    await enforceLimit(deps, 'rental-review', user.id, 20, 3600);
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
    parse(z.object({}).strict(), req.query);
    // Same visibility as the item page: public while live or rented out (owner
    // active, city open); the owner always sees their own. Else it does not exist.
    const l = await deps.db.listing.findUnique({ where: { id }, select: { userId: true, status: true, city: { select: { isOpen: true } }, user: { select: { status: true } } } });
    const isOwner = !!l && !!req.user && req.user.id === l.userId;
    const isPublic = !!l && ['LIVE', 'RENTED_OUT'].includes(l.status) && l.city.isOpen && l.user.status === 'ACTIVE';
    if (!l || (!isPublic && !(isOwner && l.status !== 'REMOVED'))) throw notFound('Item not found', 'LISTING_NOT_FOUND');
    const today = todayIst();
    const rows = await deps.db.rental.findMany({
      where: { listingId: id, status: { in: OPEN }, endDate: { gte: today }, startDate: { lte: new Date(today.getTime() + BOOK_AHEAD_DAYS * DAY_MS) } },
      orderBy: { startDate: 'asc' },
      take: 50,
      select: { startDate: true, endDate: true },
    });
    const closed = await deps.db.listingBlock.findMany({
      where: { listingId: id, endDate: { gte: today }, startDate: { lte: new Date(today.getTime() + BOOK_AHEAD_DAYS * DAY_MS) } },
      orderBy: { startDate: 'asc' },
      take: MAX_BLOCKS,
      select: { startDate: true, endDate: true },
    });
    reply.header('Cache-Control', isPublic ? 'public, max-age=60' : 'private, no-store');
    const items = [
      ...rows.map((r) => ({ startDate: ymd(r.startDate), endDate: ymd(r.endDate), kind: 'BOOKED' as const })),
      ...closed.map((b) => ({ startDate: ymd(b.startDate), endDate: ymd(b.endDate), kind: 'CLOSED' as const })),
    ].sort((a, b) => a.startDate.localeCompare(b.startDate));
    return { items };
  });

  // ------------------------------------------------------------ closed days (owner only)

  async function myListing(listingId: string, userId: string) {
    const l = await deps.db.listing.findUnique({ where: { id: listingId }, select: { id: true, userId: true, deletedAt: true } });
    // Someone else's item looks like no item at all.
    if (!l || l.userId !== userId || l.deletedAt) throw notFound('Item not found', 'LISTING_NOT_FOUND');
    return l;
  }

  app.get('/listings/:id/blocks', { preHandler: requireUser }, async (req) => {
    const user = currentUser(req);
    const { id } = parse(idParams, req.params);
    const q = parse(z.object({ cursor: z.string().max(200).optional(), limit: z.coerce.number().int().optional() }).strict(), req.query);
    await myListing(id, user.id);
    const take = clampLimit(q.limit);
    const skip = decodeCursor(q.cursor);
    const rows = await deps.db.listingBlock.findMany({ where: { listingId: id, endDate: { gte: todayIst() } }, orderBy: { startDate: 'asc' }, skip, take: take + 1 });
    return {
      items: rows.slice(0, take).map((b) => ({ id: b.id, startDate: ymd(b.startDate), endDate: ymd(b.endDate) })),
      nextCursor: rows.length > take ? encodeCursor(skip + take) : null,
    };
  });

  app.post('/listings/:id/blocks', { preHandler: [requireUser, appCheck] }, async (req) => {
    const user = currentUser(req);
    const { id } = parse(idParams, req.params);
    const body = parse(z.object({ startDate: day, endDate: day }).strict(), req.body);
    await myListing(id, user.id);
    await enforceLimit(deps, 'listing-block', user.id, 60, 3600);
    const start = asDate(body.startDate), end = asDate(body.endDate), today = todayIst();
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || ymd(start) !== body.startDate || ymd(end) !== body.endDate) throw badRequest('Pick real dates', 'BAD_DATES');
    if (start < today) throw badRequest('The start date has already passed', 'BAD_DATES');
    if (end < start) throw badRequest('The last day must be on or after the first day', 'BAD_DATES');
    if (start.getTime() - today.getTime() > BOOK_AHEAD_DAYS * DAY_MS) throw badRequest(`You can close days up to ${BOOK_AHEAD_DAYS} days ahead`, 'BAD_DATES');
    if (rentalDays(start, end) > BOOK_AHEAD_DAYS) throw badRequest(`Close at most ${BOOK_AHEAD_DAYS} days at a time`, 'BAD_DATES');

    const b = await deps.db.$transaction(async (tx) => {
      // Same lock as bookings, so a booking and a closed day can never cross.
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${id}))`;
      const ahead = await tx.listingBlock.count({ where: { listingId: id, endDate: { gte: today } } });
      if (ahead >= MAX_BLOCKS) throw badRequest(`You can have at most ${MAX_BLOCKS} closed periods. Remove an old one first.`, 'TOO_MANY_BLOCKS');
      const clash = await tx.rental.findFirst({ where: { listingId: id, status: { in: OPEN }, startDate: { lte: end }, endDate: { gte: start } }, select: { startDate: true, endDate: true } });
      if (clash) throw conflict(`Already booked from ${dayText(clash.startDate)} to ${dayText(clash.endDate)}`, 'DATES_TAKEN');
      const same = await tx.listingBlock.findFirst({ where: { listingId: id, startDate: { lte: end }, endDate: { gte: start } }, select: { id: true } });
      if (same) throw conflict('Some of these days are already closed', 'BLOCK_OVERLAP');
      return tx.listingBlock.create({ data: { listingId: id, startDate: start, endDate: end } });
    });
    return { id: b.id, startDate: ymd(b.startDate), endDate: ymd(b.endDate) };
  });

  app.delete('/listings/:id/blocks/:blockId', { preHandler: requireUser }, async (req) => {
    const user = currentUser(req);
    const { id, blockId } = parse(z.object({ id: z.uuid(), blockId: z.uuid() }).strict(), req.params);
    await myListing(id, user.id);
    await enforceLimit(deps, 'listing-block', user.id, 60, 3600);
    const del = await deps.db.listingBlock.deleteMany({ where: { id: blockId, listingId: id } });
    if (del.count !== 1) throw notFound('Not found', 'BLOCK_NOT_FOUND');
    return { ok: true };
  });

  // ------------------------------------------------------------ pickup point (owner sets, both see)

  app.put('/rentals/:id/pickup', { preHandler: [requireUser, appCheck] }, async (req) => {
    const user = currentUser(req);
    const { id } = parse(idParams, req.params);
    const body = parse(pickupBody, req.body);
    const r0 = await load(id, user.id);
    if (r0.ownerId !== user.id) throw forbidden('Only the owner of the item sets the pickup point', 'OWNER_ONLY');
    // After a block, neither side can write to the other (a block already wiped the point).
    await notBlocked(r0.ownerId, r0.seekerId);
    await enforceLimit(deps, 'rental-pickup', user.id, 20, 3600);
    const text = cleanChatText(body.text).slice(0, 200);
    if (text.length < 3) throw badRequest('Write where to meet, like a landmark or gate number', 'BAD_PICKUP');
    if (hasMobileNumber(text)) throw badRequest(PHONE_BLOCKED_MESSAGE, 'PHONE_NOT_ALLOWED');
    // 5 decimals is about 1 metre: enough to find the gate, no fake precision.
    const round = (n: number | undefined) => (n === undefined ? null : Math.round(n * 1e5) / 1e5);
    // The block check and the write run under the same lock as a block between
    // these two, so a block made at the same moment cannot be overtaken.
    const u = await withLock(deps.db, pairLockKey(r0.ownerId, r0.seekerId), async (tx) => {
      const blocked = await tx.block.count({ where: { OR: [{ blockerId: r0.ownerId, blockedId: r0.seekerId }, { blockerId: r0.seekerId, blockedId: r0.ownerId }] } });
      if (blocked) throw forbidden("You can't do this with this person", 'CHAT_BLOCKED');
      return tx.rental.updateMany({
        where: { id, ownerId: user.id, status: { in: OPEN } },
        data: { pickupText: text, pickupLat: round(body.lat), pickupLng: round(body.lng), pickupSetAt: new Date() },
      });
    });
    // Only a pickup point that was really saved is pushed to the renter.
    if (u.count !== 1) throw badRequest('You can share the pickup point once the rental is confirmed', 'BAD_STATE');
    const r = await deps.db.rental.findUniqueOrThrow({ where: { id }, include });
    await tell(r, r.seekerId, 'RENTAL_PICKUP_SET', { name: firstName(user.name) || 'The owner', item: r.listing.title });
    return serialize(r, user.id);
  });

  app.delete('/rentals/:id/pickup', { preHandler: requireUser }, async (req) => {
    const user = currentUser(req);
    const { id } = parse(idParams, req.params);
    await enforceLimit(deps, 'rental-pickup', user.id, 20, 3600);
    const r0 = await load(id, user.id);
    if (r0.ownerId !== user.id) throw forbidden('Only the owner of the item sets the pickup point', 'OWNER_ONLY');
    await notBlocked(r0.ownerId, r0.seekerId);
    await deps.db.rental.updateMany({ where: { id, ownerId: user.id }, data: NO_PICKUP });
    return serialize(await deps.db.rental.findUniqueOrThrow({ where: { id }, include }), user.id);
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
  const out = { start: 0, eve: 0, ret: 0, late: 0, review: 0, expired: 0, stale: 0, quiet: false };
  // No pushes at night (9 pm to 9 am IST); the hourly run picks them up in the morning.
  const hour = istHour(now);
  out.quiet = hour < 9 || hour >= 21;

  if (!out.quiet) {
    // Each flag is flipped with a conditional update first, so a second worker run never sends twice.
    for (const r of await deps.db.rental.findMany({ where: { status: 'CONFIRMED', startDate: tomorrow, remindedStart: false }, include, take: 500 })) {
      if ((await deps.db.rental.updateMany({ where: { id: r.id, remindedStart: false }, data: { remindedStart: true } })).count) { await both(r, 'REMIND_START'); out.start++; }
    }
    // The evening before the return day (from 6 pm).
    if (hour >= 18) {
      for (const r of await deps.db.rental.findMany({ where: { status: 'ACTIVE', endDate: tomorrow, remindedEndEve: false }, include, take: 500 })) {
        if ((await deps.db.rental.updateMany({ where: { id: r.id, remindedEndEve: false }, data: { remindedEndEve: true } })).count) { await both(r, 'REMIND_RETURN_EVE'); out.eve++; }
      }
    }
    for (const r of await deps.db.rental.findMany({ where: { status: 'ACTIVE', endDate: today, remindedEnd: false }, include, take: 500 })) {
      if ((await deps.db.rental.updateMany({ where: { id: r.id, remindedEnd: false }, data: { remindedEnd: true } })).count) { await both(r, 'REMIND_RETURN'); out.ret++; }
    }
    // Late: one reminder on day 1, 3 and 7 after the return date (only the latest one due).
    for (const r of await deps.db.rental.findMany({ where: { status: 'ACTIVE', endDate: { lt: today } }, include, take: 500 })) {
      const late = Math.round((today.getTime() - r.endDate.getTime()) / DAY_MS);
      const due = LATE_DAYS.filter((d) => d <= late && !r.lateReminders.includes(d));
      if (!due.length) continue;
      const mark = due[due.length - 1]!;
      const u = await deps.db.rental.updateMany({ where: { id: r.id, NOT: { lateReminders: { has: mark } } }, data: { lateReminders: { set: [...new Set([...r.lateReminders, ...due])] } } });
      if (u.count) { await both(r, 'REMIND_LATE', { date: dayText(r.endDate), days: String(late) }); out.late++; }
    }
    for (const r of await deps.db.rental.findMany({ where: { status: 'RETURNED', returnedAt: { lte: new Date(now.getTime() - DAY_MS) }, remindedReview: false }, include, take: 500 })) {
      if (!(await deps.db.rental.updateMany({ where: { id: r.id, remindedReview: false }, data: { remindedReview: true } })).count) continue;
      const data = { rentalId: r.id, ...(r.chatId ? { chatId: r.chatId } : {}) };
      if (!r.reviews.some((x) => x.authorId === r.seekerId)) await deps.notifier.toUser(r.seekerId, 'REMIND_REVIEW', { name: firstName(r.owner.name) }, data).catch(() => undefined);
      if (!r.reviews.some((x) => x.authorId === r.ownerId)) await deps.notifier.toUser(r.ownerId, 'REMIND_REVIEW', { name: firstName(r.seeker.name) }, data).catch(() => undefined);
      out.review++;
    }
  }
  // Proposals nobody answered in 3 days, or whose start date passed.
  out.expired = (await deps.db.rental.updateMany({ where: { status: 'PROPOSED', OR: [{ proposedAt: { lte: new Date(now.getTime() - 3 * DAY_MS) } }, { startDate: { lt: today } }] }, data: { status: 'EXPIRED', closedAt: now, ...NO_PICKUP } })).count;
  // Confirmed but never handed over, 3 days after the end date: free the dates.
  // Leaving CONFIRMED always wipes the pickup point (an exact place).
  out.stale = (await deps.db.rental.updateMany({ where: { status: 'CONFIRMED', endDate: { lt: new Date(today.getTime() - 3 * DAY_MS) } }, data: { status: 'CANCELLED', closedAt: now, ...NO_PICKUP } })).count;
  return out;
}


// ---------------------------------------------------------------- photo clean-up (worker, nightly)

/**
 * Handover, return and check photos are kept 90 days after a rental closes,
 * longer only while one of its problems is still open with the team.
 */
export async function runRentalPhotoPurge(deps: Deps, now = new Date()) {
  const before = new Date(now.getTime() - PHOTO_KEEP_DAYS * DAY_MS);
  const rows = await deps.db.rental.findMany({
    where: { closedAt: { lt: before }, photosPurgedAt: null, issues: { none: { status: 'OPEN' } } },
    select: { id: true, handoverPhotos: true, returnPhotos: true, seekerPhotos: true, issues: { select: { photos: true } } },
    take: 500,
  });
  let purged = 0;
  for (const r of rows) {
    const keys = new Set([...r.handoverPhotos, ...r.returnPhotos, ...r.seekerPhotos, ...r.issues.flatMap((i) => i.photos)]);
    for (const k of keys) await removeQuietly(deps.storage, bucketFor('handover'), k, 'rental-photo');
    await deps.db.$transaction([
      deps.db.rental.update({ where: { id: r.id }, data: { handoverPhotos: [], returnPhotos: [], seekerPhotos: [], photosPurgedAt: now } }),
      deps.db.rentalIssue.updateMany({ where: { rentalId: r.id }, data: { photos: [] } }),
    ]);
    purged++;
  }
  return { purged };
}
