import { publicTrust, trustOf } from './trust.ts';
import { z } from 'zod';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import type { Deps } from '../deps.ts';
import { currentUser, makeAppCheckGuard, requireUser } from '../plugins/auth.ts';
import { enforceLimit } from '../plugins/limits.ts';
import { clampLimit, decodeCursor, encodeCursor } from '../lib/cursor.ts';
import { badRequest, conflict, forbidden, notFound, tooMany } from '../lib/errors.ts';
import { roundCoord } from '../lib/geo.ts';
import { newShortId } from '../lib/ids.ts';
import { normalisePhone } from '../lib/phone.ts';
import { cleanListingText } from '../lib/text-filter.ts';
import { DAY_MS, istDay } from '../lib/time.ts';
import { parse } from '../lib/validate.ts';
import { withLock } from '../lib/locks.ts';
import { suggestRent } from './rentals.ts';
import { Prisma, type Category, type City, type Listing, type ListingStatus } from '../services/db.ts';
import { getSetting, getSettings } from '../services/settings.ts';
import { claimUploads } from './uploads.ts';
import { listingCapacity, lockCapacity } from './subscription-state.ts';
import { extraText, moderationFlags } from './moderation.ts';
import { hasMobileNumber } from '../lib/phone-guard.ts';
import { searchGen, shared } from '../lib/cache.ts';
import { cardInclude, serializeCard, serializeDetail, serializeOwnListing, type Origin } from './serializers.ts';
import { track } from '../services/activity.ts';
import { queueAlertMatch } from './alerts.ts';

// ---------------------------------------------------------------- input rules (section 14)

const rupees = z
  .number()
  .int('Use whole rupees')
  .min(1)
  .max(1_000_000)
  .transform((r) => r * 100);

const baseFields = {
  title: z.string().trim().min(8, 'Title must be at least 8 characters').max(80),
  description: z.string().trim().min(20, 'Description must be at least 20 characters').max(1000),
  categoryId: z.uuid(),
  areaId: z.uuid(),
  rentDay: rupees.nullable().optional(),
  rentWeek: rupees.nullable().optional(),
  rentMonth: rupees.nullable().optional(),
  deposit: rupees.nullable().optional(),
  condition: z.enum(['NEW', 'LIKE_NEW', 'GOOD', 'FAIR']),
  extra: z.record(z.string().max(40), z.union([z.string().max(100), z.number(), z.boolean()])).optional(),
  whatsappPhone: z.string().max(16).nullable().optional(),
  imageIds: z.array(z.uuid()).max(8).optional(),
  submit: z.boolean().optional(),
};

// A refundable security deposit is required on every item (returned to the renter
// when the item comes back as it went).
const deposit = rupees.refine((p) => p >= 100, 'Add a refundable security deposit');
const createBody = z.object({ ...baseFields, deposit }).strict();
const patchBody = z
  .object({
    ...baseFields,
    deposit: deposit.optional(),
    title: baseFields.title.optional(),
    description: baseFields.description.optional(),
    categoryId: baseFields.categoryId.optional(),
    areaId: baseFields.areaId.optional(),
    condition: baseFields.condition.optional(),
  })
  .strict();

/** Suggested deposit: about five days of rent, at least ₹500, rounded to ₹100. */
export function suggestDeposit(day: number | null, week: number | null, month: number | null) {
  const perDay = day ?? (week ? week / 7 : month ? month / 30 : 0);
  return Math.max(50_000, Math.round((perDay * 5) / 10_000) * 10_000);
}

const statusBody = z.object({ action: z.enum(['submit', 'rented_out', 'available', 'pause']) }).strict();

const searchQuery = z
  .object({
    city: z.uuid(),
    q: z.string().trim().max(60).optional(),
    category: z.uuid().optional(),
    area: z.uuid().optional(),
    min: z.coerce.number().int().min(0).max(1_000_000).optional(),
    max: z.coerce.number().int().min(0).max(1_000_000).optional(),
    period: z.enum(['day', 'week', 'month']).optional(),
    verified: z.enum(['true', 'false']).optional(),
    sort: z.enum(['nearest', 'newest', 'price']).default('newest'),
    lat: z.coerce.number().min(6).max(38).optional(),
    lng: z.coerce.number().min(68).max(98).optional(),
    cursor: z.string().max(200).optional(),
    limit: z.coerce.number().int().optional(),
  })
  .strict();

type ExtraField = { key: string; label?: string; type: 'text' | 'number' | 'select'; options?: string[]; required?: boolean };

function checkExtra(category: Category, extra: Record<string, unknown> | undefined) {
  const fields = (Array.isArray(category.fieldsSchema) ? category.fieldsSchema : []) as ExtraField[];
  const out: Record<string, string | number> = {};
  const known = new Map(fields.map((f) => [f.key, f]));
  for (const [k, v] of Object.entries(extra ?? {})) {
    const f = known.get(k);
    if (!f) continue; // unknown extra keys are dropped, not stored
    if (f.type === 'number') {
      const n = Number(v);
      if (!Number.isFinite(n) || n < 0 || n > 10_000_000) throw badRequest(`${f.label ?? k} must be a number`, 'BAD_EXTRA');
      out[k] = n;
    } else if (f.type === 'select') {
      if (typeof v !== 'string' || !f.options?.includes(v)) throw badRequest(`Choose ${f.label ?? k} from the list`, 'BAD_EXTRA');
      out[k] = v;
    } else {
      out[k] = cleanListingText(String(v)).text.slice(0, 100);
    }
  }
  for (const f of fields) if (f.required && out[f.key] === undefined) throw badRequest(`${f.label ?? f.key} is required`, 'BAD_EXTRA');
  return out;
}

// A number split over the title, the description and the extra fields ("…call
// 98765" + "rest of my number is 43210") is caught by reading them together.
function numberAcrossFields(title: string, description: string, extra: unknown) {
  const more = extraText(extra);
  if (hasMobileNumber(description, [title]) || (more && hasMobileNumber(more, [title, description]))) {
    throw badRequest('Please do not put phone numbers in the item details. People reach you through the app.', 'PHONE_NOT_ALLOWED');
  }
}

const minRent = (d?: number | null, w?: number | null, m?: number | null) => {
  const values = [d, w, m].filter((v): v is number => typeof v === 'number');
  return values.length ? Math.min(...values) : null;
};

// True when an edit changes what people judge the item by.
function bigChange(existing: Listing, data: Prisma.ListingUpdateInput, categoryId: string | undefined, imagesChanged: boolean) {
  if (imagesChanged) return true;
  // Extra fields (brand, model, size...) are shown on the item page like the description.
  if (data.extra !== undefined && JSON.stringify(data.extra) !== JSON.stringify(existing.extra ?? {})) return true;
  if (data.title !== undefined && data.title !== existing.title) return true;
  if (data.description !== undefined && data.description !== existing.description) return true;
  if (categoryId !== undefined && categoryId !== existing.categoryId) return true;
  return (['rentDayPaise', 'rentWeekPaise', 'rentMonthPaise'] as const).some((k) => data[k] !== undefined && data[k] !== existing[k]);
}

type Tx = Prisma.TransactionClient;

// Decides where a submitted item goes: LIVE, REVIEW, or back to DRAFT with a reason.
// Call inside a transaction that holds lockCapacity for this user.
async function decideStatus(deps: Deps, tx: Tx, userId: string, flags: string[], excludeListingId?: string) {
  const cap = await listingCapacity(tx, userId);
  const usedNow = excludeListingId
    ? cap.used - (await tx.listing.count({ where: { id: excludeListingId, status: { in: ['LIVE', 'REVIEW', 'RENTED_OUT'] } } }))
    : cap.used;
  if (!cap.hasPlan) return { status: 'DRAFT' as ListingStatus, reason: 'NEEDS_PLAN' };
  if (cap.limit !== null && usedNow >= cap.limit) return { status: 'DRAFT' as ListingStatus, reason: 'LIMIT_REACHED' };
  const moderation = await getSetting(deps.db, 'moderation');
  if (moderation.reviewNewItems || flags.length) return { status: 'REVIEW' as ListingStatus, reason: null };
  return { status: 'LIVE' as ListingStatus, reason: null };
}

const DRAFT_MESSAGES: Record<string, string> = {
  NEEDS_PLAN: 'Saved as draft. Choose a plan to go live.',
  LIMIT_REACHED: 'Saved as draft. Your plan limit is full — upgrade or pause another item.',
  CITY_CLOSED: 'Saved as draft. Your city is closed for now.',
};

async function loadOwn(deps: Deps, userId: string, id: string) {
  // Filter by owner in the query itself (not after loading) so another
  // user's id simply "does not exist" for this caller.
  const listing = await deps.db.listing.findFirst({ where: { id, userId, status: { not: 'REMOVED' } } });
  if (!listing) throw notFound('Item not found');
  return listing;
}

function originFrom(q: { lat?: number; lng?: number }, fallback: Origin | null): Origin | null {
  if (q.lat !== undefined && q.lng !== undefined) return { lat: roundCoord(q.lat), lng: roundCoord(q.lng) };
  return fallback;
}

async function blockedIds(deps: Deps, userId: string | undefined) {
  if (!userId) return [];
  const rows = await deps.db.block.findMany({
    where: { OR: [{ blockerId: userId }, { blockedId: userId }] },
    select: { blockerId: true, blockedId: true },
  });
  return rows.map((r) => (r.blockerId === userId ? r.blockedId : r.blockerId));
}

const viewerKey = (req: FastifyRequest) => req.user?.id ?? req.deviceId ?? req.ip;

export default async function listingRoutes(app: FastifyInstance, deps: Deps) {
  const appCheck = makeAppCheckGuard(deps);
  const searchLimit = async (req: FastifyRequest) => {
    await enforceLimit(deps, 'search', req.user?.id ?? req.deviceId ?? req.ip, deps.env.RATE_LIMIT_SEARCH_PER_MIN, 60);
  };

  // ------------------------------------------------------------ create

  app.post('/listings', { preHandler: requireUser }, async (req) => {
    const user = currentUser(req);
    const body = parse(createBody, req.body);
    await enforceLimit(deps, 'listing-create', user.id, 20, 24 * 3600, 'You have added many items today. Please try tomorrow.');

    // New accounts get a smaller allowance for their first day (anti-spam).
    if (Date.now() - user.createdAt.getTime() < DAY_MS) {
      const limits = await getSetting(deps.db, 'limits');
      const made = await deps.db.listing.count({ where: { userId: user.id } });
      if (made >= limits.newAccountListingsFirstDay) throw tooMany('New accounts can add a few items on the first day. Please try again tomorrow.');
    }

    if (!user.cityId) throw badRequest('Choose your city first', 'NO_CITY');
    const city = await deps.db.city.findUnique({ where: { id: user.cityId } });
    if (!city?.isOpen) throw badRequest('Your city is not open for new items yet', 'CITY_NOT_OPEN');
    const area = await deps.db.area.findFirst({ where: { id: body.areaId, cityId: city.id } });
    if (!area) throw badRequest('Choose an area in your city', 'BAD_AREA');
    const category = await deps.db.category.findFirst({ where: { id: body.categoryId, isActive: true } });
    if (!category) throw badRequest('Choose a category', 'BAD_CATEGORY');

    const low = minRent(body.rentDay, body.rentWeek, body.rentMonth);
    if (low === null) throw badRequest('Add rent per day, week or month', 'NO_RENT');

    let whatsappPhone: string | null = null;
    if (body.whatsappPhone) {
      whatsappPhone = normalisePhone(body.whatsappPhone);
      if (!whatsappPhone) throw badRequest('Enter a valid 10-digit WhatsApp number', 'BAD_PHONE');
    }

    const title = cleanListingText(body.title);
    const description = cleanListingText(body.description);
    if (title.text.length < 8) throw badRequest('Title is too short after removing contact details', 'TITLE_SHORT');
    const extra = checkExtra(category, body.extra);
    numberAcrossFields(title.text, description.text, extra);

    const imageIds = body.imageIds ?? [];
    if (body.submit && imageIds.length < 1) throw badRequest('Add at least one photo', 'NO_PHOTOS');
    const uploads = await claimUploads(deps, user.id, imageIds, 'listing');
    if (uploads.some((u) => u.status === 'ATTACHED')) throw badRequest('A photo is already used on another item', 'UPLOAD_USED');

    const flags = body.submit
      ? await moderationFlags(deps.db, {
          userId: user.id,
          cityId: city.id,
          categoryId: category.id,
          title: title.text,
          description: description.text,
          minRentPaise: low,
          dhashes: uploads.map((u) => u.dhash!).filter(Boolean),
          extra,
        })
      : [];
    let decision: { status: ListingStatus; reason: string | null } = { status: 'DRAFT', reason: null };

    const listing = await deps.db.$transaction(async (tx) => {
      // First-day allowance of a new account, counted again under a lock so
      // parallel creates cannot all pass it.
      if (Date.now() - user.createdAt.getTime() < DAY_MS) {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`new-items:${user.id}`}))`;
        const { newAccountListingsFirstDay } = await getSetting(deps.db, 'limits');
        if ((await tx.listing.count({ where: { userId: user.id } })) >= newAccountListingsFirstDay) {
          throw tooMany('New accounts can add a few items on the first day. Please try again tomorrow.');
        }
      }
      if (body.submit) {
        await lockCapacity(tx, user.id);
        decision = await decideStatus(deps, tx, user.id, flags);
      }
      const created = await tx.listing.create({
        data: {
          shortId: newShortId(),
          userId: user.id, // owner always from the token
          cityId: city.id,
          areaId: area.id,
          categoryId: category.id,
          title: title.text,
          description: description.text,
          rentDayPaise: body.rentDay ?? null,
          rentWeekPaise: body.rentWeek ?? null,
          rentMonthPaise: body.rentMonth ?? null,
          minRentPaise: low,
          depositPaise: body.deposit ?? null,
          condition: body.condition,
          extra,
          whatsappPhone,
          status: decision.status,
          hiddenReason: decision.reason,
          afterReview: null,
          approxLat: roundCoord(area.lat),
          approxLng: roundCoord(area.lng),
          moderationFlags: flags,
          publishedAt: decision.status === 'LIVE' ? new Date() : null,
          images: {
            create: uploads.map((u, i) => ({
              storageKey: u.finalKey!,
              width: u.width ?? 0,
              height: u.height ?? 0,
              sortOrder: i,
              hash: u.hash ?? '',
              dhash: u.dhash ?? '0',
            })),
          },
        },
        include: { ...cardInclude, images: { orderBy: { sortOrder: 'asc' } }, city: true },
      });
      // updateMany with status check: a photo can be attached to one item only.
      if (uploads.length) {
        const res = await tx.upload.updateMany({ where: { id: { in: imageIds }, status: 'READY' }, data: { status: 'ATTACHED' } });
        if (res.count !== uploads.length) throw conflict('A photo is already used on another item', 'UPLOAD_USED');
      }
      if (!user.isLister) await tx.user.update({ where: { id: user.id }, data: { isLister: true } });
      return created;
    });

    track(deps, user.id, 'LISTING_CREATE', { listingId: listing.id, categoryId: listing.categoryId });
    if (listing.status === 'LIVE') await queueAlertMatch(deps, listing.id);
    return {
      listing: await serializeOwnListing(deps.storage, listing),
      warnings: title.removed || description.removed ? ['CONTACT_REMOVED'] : [],
      message: decision.reason ? DRAFT_MESSAGES[decision.reason] : decision.status === 'REVIEW' ? 'Submitted. We will check it shortly.' : null,
    };
  });

  // ------------------------------------------------------------ edit

  app.patch('/listings/:id', { preHandler: requireUser }, async (req) => {
    const user = currentUser(req);
    const { id } = parse(z.object({ id: z.uuid() }).strict(), req.params);
    const body = parse(patchBody, req.body);
    await enforceLimit(deps, 'listing-edit', user.id, 60, 3600, 'You have made many changes. Please wait a little.');
    const existing = await loadOwn(deps, user.id, id);

    const data: Prisma.ListingUpdateInput = {};
    let removed = false;
    if (body.title !== undefined) {
      const t = cleanListingText(body.title);
      if (t.text.length < 8) throw badRequest('Title is too short after removing contact details', 'TITLE_SHORT');
      data.title = t.text;
      removed ||= t.removed;
    }
    if (body.description !== undefined) {
      const d = cleanListingText(body.description);
      data.description = d.text;
      removed ||= d.removed;
    }
    if (body.areaId) {
      const area = await deps.db.area.findFirst({ where: { id: body.areaId, cityId: existing.cityId } });
      if (!area) throw badRequest('Choose an area in your city', 'BAD_AREA');
      data.area = { connect: { id: area.id } };
      data.approxLat = roundCoord(area.lat);
      data.approxLng = roundCoord(area.lng);
    }
    let category: Category | null = null;
    if (body.categoryId) {
      category = await deps.db.category.findFirst({ where: { id: body.categoryId, isActive: true } });
      if (!category) throw badRequest('Choose a category', 'BAD_CATEGORY');
      data.category = { connect: { id: category.id } };
    }
    if (body.extra !== undefined) {
      category ??= await deps.db.category.findUniqueOrThrow({ where: { id: existing.categoryId } });
      data.extra = checkExtra(category, body.extra);
    }
    if (data.title !== undefined || data.description !== undefined || data.extra !== undefined) {
      numberAcrossFields(String(data.title ?? existing.title), String(data.description ?? existing.description), data.extra ?? existing.extra);
    }
    const d = body.rentDay !== undefined ? body.rentDay : existing.rentDayPaise;
    const w = body.rentWeek !== undefined ? body.rentWeek : existing.rentWeekPaise;
    const m = body.rentMonth !== undefined ? body.rentMonth : existing.rentMonthPaise;
    const low = minRent(d, w, m);
    if (low === null) throw badRequest('Add rent per day, week or month', 'NO_RENT');
    Object.assign(data, { rentDayPaise: d, rentWeekPaise: w, rentMonthPaise: m, minRentPaise: low });
    if (body.deposit !== undefined) data.depositPaise = body.deposit;
    if (body.condition) data.condition = body.condition;
    if (body.whatsappPhone !== undefined) {
      if (body.whatsappPhone === null || body.whatsappPhone === '') data.whatsappPhone = null;
      else {
        const p = normalisePhone(body.whatsappPhone);
        if (!p) throw badRequest('Enter a valid 10-digit WhatsApp number', 'BAD_PHONE');
        data.whatsappPhone = p;
      }
    }

    let imagesChanged = false;
    let newUploads: Awaited<ReturnType<typeof claimUploads>> | null = null;
    if (body.imageIds) {
      const current = await deps.db.listingImage.findMany({ where: { listingId: id } });
      const keep = new Set(current.map((c) => c.id));
      // imageIds may mix existing image ids and new upload ids.
      const fresh = body.imageIds.filter((x) => !keep.has(x));
      imagesChanged = fresh.length > 0 || current.length !== body.imageIds.length;
      newUploads = await claimUploads(deps, user.id, fresh, 'listing');
      if (newUploads.some((u) => u.status === 'ATTACHED')) throw badRequest('A photo is already used on another item', 'UPLOAD_USED');
      if (body.imageIds.length === 0 && existing.status !== 'DRAFT') throw badRequest('Add at least one photo', 'NO_PHOTOS');
    }

    // Edits to an item the public can see (LIVE, RENTED_OUT) or one waiting in
    // review re-run the automatic checks. RENTED_OUT is public too (item page and
    // share link), so it must not be a way to change an item without review.
    const visible = ['LIVE', 'REVIEW', 'RENTED_OUT'].includes(existing.status);
    let message: string | null = null;
    if (visible) {
      const flags = await moderationFlags(deps.db, {
        userId: user.id,
        cityId: existing.cityId,
        categoryId: category?.id ?? existing.categoryId,
        title: (data.title as string) ?? existing.title,
        description: (data.description as string) ?? existing.description,
        minRentPaise: low,
        dhashes: newUploads?.map((u) => u.dhash!).filter(Boolean) ?? [],
        listingId: id,
        extra: data.extra ?? existing.extra,
      });
      data.moderationFlags = flags;
      const cap = await listingCapacity(deps.db, user.id);
      if (!cap.hasPlan) {
        // Plan ran out while editing: save the work, park the item.
        data.status = 'DRAFT';
        data.hiddenReason = 'NEEDS_PLAN';
        message = DRAFT_MESSAGES.NEEDS_PLAN!;
      } else if (
        (existing.status === 'LIVE' || existing.status === 'RENTED_OUT') &&
        (flags.length || ((await getSetting(deps.db, 'moderation')).reviewNewItems && bigChange(existing, data, body.categoryId, imagesChanged)))
      ) {
        // With review on, what people judge an item by (title, text, photos,
        // category, price) is checked again before it is shown. Approval puts
        // the item back the way the owner had it (live or rented out).
        data.status = 'REVIEW';
        data.afterReview = existing.status;
        message = 'Saved. We will check the changes shortly.';
      }
      // An item already in REVIEW stays there (its afterReview is kept).
    }

    const updated = await deps.db.$transaction(async (tx) => {
      // Same lock as every other slot change, so an edit cannot race a submit.
      await lockCapacity(tx, user.id);
      if (body.imageIds) {
        await tx.listingImage.deleteMany({ where: { listingId: id, id: { notIn: body.imageIds } } });
        const existingImgs = await tx.listingImage.findMany({ where: { listingId: id } });
        const byId = new Map(existingImgs.map((i) => [i.id, i]));
        const uploadById = new Map((newUploads ?? []).map((u) => [u.id, u]));
        for (const [i, imgId] of body.imageIds.entries()) {
          if (byId.has(imgId)) {
            await tx.listingImage.update({ where: { id: imgId }, data: { sortOrder: i } });
          } else {
            const u = uploadById.get(imgId)!;
            await tx.listingImage.create({
              data: { listingId: id, storageKey: u.finalKey!, width: u.width ?? 0, height: u.height ?? 0, sortOrder: i, hash: u.hash ?? '', dhash: u.dhash ?? '0' },
            });
          }
        }
        if (newUploads?.length) {
          const res = await tx.upload.updateMany({ where: { id: { in: newUploads.map((u) => u.id) }, status: 'READY' }, data: { status: 'ATTACHED' } });
          if (res.count !== newUploads.length) throw conflict('A photo is already used on another item', 'UPLOAD_USED');
        }
      }
      return tx.listing.update({
        where: { id },
        data,
        include: { ...cardInclude, images: { orderBy: { sortOrder: 'asc' } }, city: true },
      });
    });
    track(deps, user.id, 'LISTING_EDIT', { listingId: id, categoryId: updated.categoryId });
    return { listing: await serializeOwnListing(deps.storage, updated), warnings: removed ? ['CONTACT_REMOVED'] : [], message };
  });

  app.delete('/listings/:id', { preHandler: requireUser }, async (req) => {
    const user = currentUser(req);
    const { id } = parse(z.object({ id: z.uuid() }).strict(), req.params);
    await enforceLimit(deps, 'listing-delete', user.id, 60, 3600);
    await loadOwn(deps, user.id, id);
    await deps.db.listing.update({ where: { id }, data: { status: 'REMOVED', deletedAt: new Date(), featuredUntil: null } });
    return { ok: true };
  });

  app.post('/listings/:id/status', { preHandler: requireUser }, async (req) => {
    const user = currentUser(req);
    const { id } = parse(z.object({ id: z.uuid() }).strict(), req.params);
    const { action } = parse(statusBody, req.body);
    await enforceLimit(deps, 'listing-status', user.id, 60, 3600);
    await loadOwn(deps, user.id, id);

    // Check and write in one transaction under the owner's capacity lock, so
    // parallel "submit" / "available" calls cannot pass the plan limit.
    const { updated, message, firstLive } = await deps.db.$transaction(async (tx) => {
      await lockCapacity(tx, user.id);
      const l = await tx.listing.findFirst({ where: { id, userId: user.id, status: { not: 'REMOVED' } } });
      if (!l) throw notFound('Item not found');
      const city = await tx.city.findUniqueOrThrow({ where: { id: l.cityId } });

      let next: Prisma.ListingUncheckedUpdateInput = {};
      let msg: string | null = null;
      const goLive = async () => {
        if (!city.isOpen) {
          return { status: 'DRAFT' as ListingStatus, hiddenReason: 'CITY_CLOSED', moderationFlags: l.moderationFlags, msg: DRAFT_MESSAGES.CITY_CLOSED! };
        }
        const imgs = await tx.listingImage.findMany({ where: { listingId: id }, select: { dhash: true } });
        if (imgs.length < 1) throw badRequest('Add at least one photo', 'NO_PHOTOS');
        // The checks run again on what the item says now: a draft or paused item
        // may have been edited since its flags were last worked out.
        const flags = await moderationFlags(deps.db, {
          userId: user.id,
          cityId: l.cityId,
          categoryId: l.categoryId,
          title: l.title,
          description: l.description,
          minRentPaise: l.minRentPaise,
          dhashes: imgs.map((i) => i.dhash).filter((h) => h && h !== '0'),
          listingId: id,
          extra: l.extra,
        });
        const decision = await decideStatus(deps, tx, user.id, flags, id);
        return { status: decision.status, hiddenReason: decision.reason, moderationFlags: flags, msg: decision.reason ? DRAFT_MESSAGES[decision.reason]! : null };
      };

      if (action === 'rented_out') {
        if (l.status === 'REVIEW') next = { afterReview: 'RENTED_OUT' }; // stays in review; approval brings it back rented out
        else if (l.status !== 'LIVE') throw badRequest('Only live items can be marked rented out', 'BAD_STATE');
        else next = { status: 'RENTED_OUT' };
      } else if (action === 'pause') {
        if (!['LIVE', 'RENTED_OUT', 'REVIEW'].includes(l.status)) throw badRequest('This item is not live', 'BAD_STATE');
        next = { status: 'HIDDEN', hiddenReason: 'PAUSED', afterReview: null };
      } else if (action === 'available') {
        if (l.status === 'RENTED_OUT') next = { status: 'LIVE' };
        else if (l.status === 'REVIEW') next = { afterReview: null }; // stays in review; approval makes it live
        else if (l.status === 'HIDDEN' && l.hiddenReason === 'PAUSED') {
          const r = await goLive();
          next = { status: r.status, hiddenReason: r.hiddenReason, moderationFlags: r.moderationFlags, afterReview: null };
          msg = r.msg;
        } else throw badRequest('This item cannot be made available', 'BAD_STATE');
      } else {
        // submit: drafts, and items parked because the plan ended
        const parked = l.status === 'HIDDEN' && ['PLAN_ENDED', 'OVER_LIMIT', 'NEEDS_PLAN'].includes(l.hiddenReason ?? '');
        if (l.status !== 'DRAFT' && !parked) throw badRequest('Only drafts can be submitted', 'BAD_STATE');
        if (!l.depositPaise) throw badRequest('Add a refundable security deposit first', 'DEPOSIT_NEEDED');
        const r = await goLive();
        next = { status: r.status, hiddenReason: r.hiddenReason, moderationFlags: r.moderationFlags, afterReview: null };
        msg = r.msg;
      }
      const first = next.status === 'LIVE' && !l.publishedAt;
      if (first) next.publishedAt = new Date();
      if (next.status === 'LIVE') next.hiddenReason = null;

      const row = await tx.listing.update({
        where: { id },
        data: next,
        include: { ...cardInclude, images: { orderBy: { sortOrder: 'asc' } }, city: true },
      });
      return { updated: row, message: msg, firstLive: first };
    });
    if (firstLive && updated.status === 'LIVE') await queueAlertMatch(deps, id);
    return { listing: await serializeOwnListing(deps.storage, updated), message };
  });

  app.get('/listings/mine', { preHandler: requireUser }, async (req) => {
    const user = currentUser(req);
    const q = parse(z.object({ cursor: z.string().max(200).optional(), limit: z.coerce.number().int().optional() }).strict(), req.query);
    const take = clampLimit(q.limit);
    const offset = decodeCursor(q.cursor);
    const rows = await deps.db.listing.findMany({
      where: { userId: user.id, status: { not: 'REMOVED' } },
      orderBy: { updatedAt: 'desc' },
      skip: offset,
      take: take + 1,
      include: { ...cardInclude, images: { orderBy: { sortOrder: 'asc' } }, city: true },
    });
    const items = await Promise.all(rows.slice(0, take).map((l) => serializeOwnListing(deps.storage, l)));
    return { items, nextCursor: rows.length > take ? encodeCursor(offset + take) : null };
  });

  // ------------------------------------------------------------ public read

  // The search itself. Depends only on its inputs, so its result can be cached.
  async function runSearch(q: z.infer<typeof searchQuery>, city: City, blocked: string[], text: string | undefined, offset: number, take: number) {
      let fallback: Origin = { lat: city.lat, lng: city.lng };
      if (q.area) {
        const area = await deps.db.area.findFirst({ where: { id: q.area, cityId: city.id } });
        if (area) fallback = { lat: area.lat, lng: area.lng };
      }
      const origin = originFrom(q, fallback)!;

      const priceCol =
        q.period === 'day'
          ? Prisma.sql`l."rentDayPaise"`
          : q.period === 'week'
            ? Prisma.sql`l."rentWeekPaise"`
            : q.period === 'month'
              ? Prisma.sql`l."rentMonthPaise"`
              : Prisma.sql`l."minRentPaise"`;

      // Everything below is built from Prisma.sql fragments: values are always
      // bound parameters, never pasted into the SQL text.
      const where: Prisma.Sql[] = [
        Prisma.sql`l.status = 'LIVE'`,
        Prisma.sql`c."isOpen" = true`,
        Prisma.sql`l."cityId" = ${city.id}::uuid`,
        Prisma.sql`u.status = 'ACTIVE'`,
      ];
      if (q.category) where.push(Prisma.sql`l."categoryId" = ${q.category}::uuid`);
      if (q.area) where.push(Prisma.sql`l."areaId" = ${q.area}::uuid`);
      if (q.period) where.push(Prisma.sql`${priceCol} IS NOT NULL`);
      if (q.min !== undefined) where.push(Prisma.sql`${priceCol} >= ${q.min * 100}`);
      if (q.max !== undefined) where.push(Prisma.sql`${priceCol} <= ${q.max * 100}`);
      if (q.verified === 'true') where.push(Prisma.sql`u."idVerified" = true`);
      if (blocked.length) where.push(Prisma.sql`l."userId" NOT IN (${Prisma.join(blocked.map((b) => Prisma.sql`${b}::uuid`))})`);
      if (text) {
        const like = `%${text.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
        where.push(
          Prisma.sql`(to_tsvector('simple', coalesce(l.title,'') || ' ' || coalesce(l.description,'')) @@ plainto_tsquery('simple', ${text}) OR l.title ILIKE ${like})`,
        );
      }
      const whereSql = Prisma.join(where, ' AND ');
      const dist = Prisma.sql`(6371 * acos(least(1, cos(radians(${origin.lat})) * cos(radians(l."approxLat")) * cos(radians(l."approxLng") - radians(${origin.lng})) + sin(radians(${origin.lat})) * sin(radians(l."approxLat")))))`;
      const order =
        q.sort === 'nearest'
          ? Prisma.sql`${dist} ASC, l."publishedAt" DESC`
          : q.sort === 'price'
            ? Prisma.sql`${priceCol} ASC, l."publishedAt" DESC`
            : Prisma.sql`l."publishedAt" DESC NULLS LAST, l.id`;

      const from = Prisma.sql`FROM "Listing" l JOIN "City" c ON c.id = l."cityId" JOIN "User" u ON u.id = l."userId"`;
      const [ids, countRows] = await Promise.all([
        deps.db.$queryRaw<Array<{ id: string }>>`SELECT l.id ${from} WHERE ${whereSql} ORDER BY ${order} LIMIT ${take + 1} OFFSET ${offset}`,
        deps.db.$queryRaw<Array<{ n: bigint }>>`SELECT count(*)::bigint AS n ${from} WHERE ${whereSql}`,
      ]);
      const total = Number(countRows[0]?.n ?? 0);
      const pageIds = ids.slice(0, take).map((r) => r.id);
      const rows = await deps.db.listing.findMany({ where: { id: { in: pageIds } }, include: cardInclude });
      const byId = new Map(rows.map((r) => [r.id, r]));

      const showDistance = q.sort === 'nearest' || (q.lat !== undefined && q.lng !== undefined) || !!q.area;
      const items = await Promise.all(
        pageIds
          .map((id) => byId.get(id))
          .filter((l): l is NonNullable<typeof l> => !!l)
          .map((l) => serializeCard(deps.storage, l, { origin: showDistance ? origin : null })),
      );
      return { items, total, hasMore: ids.length > take };
  }

  app.get('/listings', { preHandler: [searchLimit, appCheck] }, async (req) => {
    const q = parse(searchQuery, req.query);
    const take = clampLimit(q.limit);
    const offset = decodeCursor(q.cursor);
    const city = await deps.db.city.findUnique({ where: { id: q.city } });
    if (!city || !city.isOpen) return { items: [], total: 0, nextCursor: null };
    const blocked = await blockedIds(deps, req.user?.id);
    const text = q.q?.replace(/\s+/g, ' ').trim();

    // The same page is asked for by many people at once (home feed, popular
    // searches). When nothing in the answer depends on who is asking (no
    // blocks, no GPS position) it comes from a 20-second shared cache. The
    // "saved" hearts are per person and are added after.
    const cacheable = blocked.length === 0 && q.lat === undefined && q.lng === undefined;
    const key = `search:${await searchGen(deps.redis)}:${JSON.stringify([q.city, text?.toLowerCase() ?? '', q.category ?? '', q.area ?? '', q.min ?? '', q.max ?? '', q.period ?? '', q.verified ?? '', q.sort, offset, take])}`;
    const run = () => runSearch(q, city, blocked, text, offset, take);
    const page = cacheable ? await shared(deps.redis, key, 20, run) : await run();

    const pageIds = page.items.map((i) => i.id);
    const saved =
      req.user && pageIds.length
        ? new Set((await deps.db.favorite.findMany({ where: { userId: req.user.id, listingId: { in: pageIds } }, select: { listingId: true } })).map((f) => f.listingId))
        : new Set<string>();
    const items = page.items.map((i) => ({ ...i, saved: saved.has(i.id) }));
    const total = page.total;

    // Insights log (no user id, ever). First page only so paging does not inflate numbers.
    if (offset === 0 && (text || q.category)) {
      // Separate per-person history for staff (Activity tab); kept 180 days.
      track(deps, req.user?.id, 'SEARCH', { query: text, categoryId: q.category ?? null, cityId: city.id, resultCount: total });
      void deps.db.searchLog
        // Digit runs are dropped so a number typed into search never lands in insights.
        .create({ data: { cityId: city.id, query: text?.toLowerCase().replace(/\d{5,}/g, '#').slice(0, 60) ?? null, categoryId: q.category ?? null, resultCount: total } })
        .catch(() => undefined); // not awaited: insights must never slow a search down
    }
    return { items, total, nextCursor: page.hasMore ? encodeCursor(offset + take) : null };
  });

  app.get('/listings/featured', { preHandler: searchLimit }, async (req) => {
    const q = parse(z.object({ city: z.uuid() }).strict(), req.query);
    const blocked = await blockedIds(deps, req.user?.id);
    const { sponsoredPerCity } = await getSetting(deps.db, 'limits');
    const load = async () => {
      const rows = await deps.db.listing.findMany({
        where: {
          cityId: q.city,
          status: 'LIVE',
          city: { isOpen: true },
          featuredUntil: { gt: new Date() },
          userId: blocked.length ? { notIn: blocked } : undefined,
        },
        orderBy: { featuredUntil: 'asc' },
        take: sponsoredPerCity,
        include: cardInclude,
      });
      return { items: await Promise.all(rows.map((l) => serializeCard(deps.storage, l))) };
    };
    // Same row for everyone in a city unless they have blocked someone.
    return blocked.length ? load() : shared(deps.redis, `featured:${await searchGen(deps.redis)}:${q.city}`, 30, load);
  });

  // Hint shown under the deposit field while adding an item (worked out here, not in the app).
  app.get('/listings/deposit-suggestion', { preHandler: requireUser }, async (req) => {
    const q = parse(
      z
        .object({ rentDay: z.coerce.number().int().min(1).max(1_000_000).optional(), rentWeek: z.coerce.number().int().min(1).max(1_000_000).optional(), rentMonth: z.coerce.number().int().min(1).max(1_000_000).optional() })
        .strict(),
      req.query,
    );
    const p = (r?: number) => (r ? r * 100 : null);
    return { depositPaise: suggestDeposit(p(q.rentDay), p(q.rentWeek), p(q.rentMonth)) };
  });

  // ------------------------------------------------------------ recently viewed, similar

  // Live items a person can see now, in the order asked for.
  async function liveCards(ids: string[], viewerId: string | undefined) {
    if (!ids.length) return [];
    const blocked = await blockedIds(deps, viewerId);
    const rows = await deps.db.listing.findMany({
      where: { id: { in: ids }, status: 'LIVE', city: { isOpen: true }, user: { status: 'ACTIVE' }, userId: blocked.length ? { notIn: blocked } : undefined },
      include: cardInclude,
    });
    const byId = new Map(rows.map((r) => [r.id, r]));
    const ordered = ids.map((id) => byId.get(id)).filter((r): r is NonNullable<typeof r> => !!r);
    return Promise.all(ordered.map((l) => serializeCard(deps.storage, l)));
  }

  // Signed-in: from the person's own view history (last 30 days, after "Clear").
  app.get('/me/recently-viewed', { preHandler: requireUser }, async (req) => {
    const user = currentUser(req);
    parse(z.object({}).strict(), req.query);
    const since = new Date(Math.max(Date.now() - 30 * 24 * 3600 * 1000, user.recentClearedAt?.getTime() ?? 0));
    const views = await deps.db.userActivity.findMany({
      where: { userId: user.id, type: 'VIEW_ITEM', createdAt: { gt: since }, listingId: { not: null } },
      orderBy: { createdAt: 'desc' },
      select: { listingId: true },
      take: 200,
    });
    const ids = [...new Set(views.map((v) => v.listingId!))].slice(0, 40);
    return { items: (await liveCards(ids, user.id)).slice(0, 20) };
  });

  app.delete('/me/recently-viewed', { preHandler: requireUser }, async (req) => {
    const user = currentUser(req);
    await enforceLimit(deps, 'recent-clear', user.id, 20, 3600);
    await deps.db.user.update({ where: { id: user.id }, data: { recentClearedAt: new Date() } });
    return { ok: true };
  });

  // Guests keep the ids on the phone; this turns them into cards (live items only).
  app.get('/listings/cards', { preHandler: searchLimit }, async (req) => {
    const q = parse(z.object({ ids: z.string().max(800) }).strict(), req.query);
    const ids = parse(z.array(z.uuid()).min(1).max(20), [...new Set(q.ids.split(',').map((x) => x.trim()).filter(Boolean))]);
    return { items: await liveCards(ids, req.user?.id) };
  });

  // Same city and category: same area first, then the closest rent, then newest.
  app.get('/listings/:id/similar', { preHandler: searchLimit }, async (req) => {
    const { id } = parse(z.object({ id: z.uuid() }).strict(), req.params);
    parse(z.object({}).strict(), req.query);
    const base = await deps.db.listing.findUnique({ where: { id }, select: { id: true, cityId: true, categoryId: true, areaId: true, minRentPaise: true, status: true } });
    if (!base || !['LIVE', 'RENTED_OUT', 'HIDDEN'].includes(base.status)) throw notFound('This item is no longer available', 'LISTING_GONE');
    const blocked = await blockedIds(deps, req.user?.id);
    const load = async () => {
      const rows = await deps.db.listing.findMany({
        where: {
          cityId: base.cityId,
          categoryId: base.categoryId,
          status: 'LIVE',
          id: { not: base.id },
          city: { isOpen: true },
          user: { status: 'ACTIVE' },
          userId: blocked.length ? { notIn: blocked } : undefined,
        },
        orderBy: { publishedAt: 'desc' },
        take: 60,
        include: cardInclude,
      });
      rows.sort(
        (a, b) =>
          Number(b.areaId === base.areaId) - Number(a.areaId === base.areaId) ||
          Math.abs(a.minRentPaise - base.minRentPaise) - Math.abs(b.minRentPaise - base.minRentPaise) ||
          (b.publishedAt?.getTime() ?? 0) - (a.publishedAt?.getTime() ?? 0),
      );
      return { items: await Promise.all(rows.slice(0, 10).map((l) => serializeCard(deps.storage, l))) };
    };
    return blocked.length ? load() : shared(deps.redis, `similar:${await searchGen(deps.redis)}:${id}`, 60, load);
  });

  // App Links land on /i/<shortId>; the app swaps it for the listing id.
  app.get('/listings/by-short/:shortId', { preHandler: searchLimit }, async (req) => {
    const { shortId } = parse(z.object({ shortId: z.string().regex(/^[A-Z0-9]{10}$/) }).strict(), req.params);
    const l = await deps.db.listing.findUnique({ where: { shortId }, select: { id: true, status: true, city: { select: { isOpen: true } }, user: { select: { status: true } } } });
    if (!l || l.status !== 'LIVE' || !l.city.isOpen || l.user.status !== 'ACTIVE') throw notFound('This item is no longer available', 'LISTING_GONE');
    return { id: l.id };
  });

  app.get('/listings/:id', { preHandler: searchLimit }, async (req) => {
    const { id } = parse(z.object({ id: z.uuid() }).strict(), req.params);
    const q = parse(z.object({ lat: z.coerce.number().optional(), lng: z.coerce.number().optional() }).strict(), req.query);
    const l = await deps.db.listing.findUnique({
      where: { id },
      include: {
        ...cardInclude,
        images: { orderBy: { sortOrder: 'asc' } },
        city: true,
        user: { select: { id: true, idVerified: true, name: true, createdAt: true, status: true, ratingSum: true, ratingCount: true, replyMinutes: true, replyRate: true, shop: { select: { shortId: true, shopName: true } } } },
      },
    });
    const isOwner = !!req.user && l?.userId === req.user.id;
    const visible = l && (isOwner || (['LIVE', 'RENTED_OUT'].includes(l.status) && l.city.isOpen && l.user.status === 'ACTIVE'));
    if (!l || !visible) throw notFound('This item is no longer available', 'LISTING_GONE');
    const blocked = await blockedIds(deps, req.user?.id);
    if (blocked.includes(l.userId)) throw notFound('This item is no longer available', 'LISTING_GONE');

    // One view per viewer per day.
    if (!isOwner) {
      const fresh = await deps.redis.set(`view:${id}:${viewerKey(req)}:${istDay()}`, '1', 'EX', 26 * 3600, 'NX');
      if (fresh === 'OK') {
        await deps.db.listing.update({ where: { id }, data: { viewCount: { increment: 1 } } });
        track(deps, req.user?.id, 'VIEW_ITEM', { listingId: id, otherUserId: l.userId, categoryId: l.categoryId });
      }
    }
    const saved = req.user ? !!(await deps.db.favorite.findUnique({ where: { userId_listingId: { userId: req.user.id, listingId: id } } })) : false;
    const origin = q.lat !== undefined && q.lng !== undefined ? { lat: roundCoord(q.lat), lng: roundCoord(q.lng) } : null;
    const [rentalsDone, chats] = await Promise.all([
      deps.db.rental.count({ where: { ownerId: l.userId, status: 'RETURNED' } }),
      isOwner ? deps.db.chat.count({ where: { listingId: id } }) : Promise.resolve(0),
    ]);
    const quotes = [1, 3, 7].map((days) => ({ days, rentPaise: suggestRent(l, days) })).filter((x) => x.rentPaise > 0);
    const stats = { views: l.viewCount, chats, whatsapp: l.waClickCount };
    const trust = publicTrust(trustOf(l.user, rentalsDone));
    return { ...(await serializeDetail(deps.storage, l, { origin, saved, isOwner, rentalsDone, trust, quotes, stats })), status: l.status === 'RENTED_OUT' ? 'RENTED_OUT' : 'LIVE' };
  });

  // ------------------------------------------------------------ WhatsApp contact (A-11)

  app.post('/listings/:id/contact', { preHandler: [requireUser, appCheck] }, async (req) => {
    const user = currentUser(req);
    const { id } = parse(z.object({ id: z.uuid() }).strict(), req.params);
    await enforceLimit(deps, 'contact-burst', user.id, 20, 60, 'Please slow down a little.');

    const l = await deps.db.listing.findUnique({ where: { id }, include: { city: true, user: { select: { id: true, phone: true, status: true } } } });
    if (!l || l.status !== 'LIVE' || !l.city.isOpen || l.user.status !== 'ACTIVE') throw notFound('This item is no longer available', 'LISTING_GONE');
    if (l.userId === user.id) throw badRequest('This is your own item', 'OWN_LISTING');
    const block = await deps.db.block.findFirst({
      where: { OR: [{ blockerId: l.userId, blockedId: user.id }, { blockerId: user.id, blockedId: l.userId }] },
    });
    if (block) throw forbidden('You cannot contact this owner', 'BLOCKED');

    const settings = await getSettings(deps.db);
    const day = istDay();
    // Check and record under one lock per person, so parallel taps cannot all
    // pass the daily limit and each get an owner's number.
    const allowed = await withLock(deps.db, `contact:${user.id}`, async (tx) => {
      const already = await tx.contactEvent.findUnique({ where: { seekerId_ownerId_day: { seekerId: user.id, ownerId: l.userId, day } } });
      if (already) return true;
      const owners = await tx.contactEvent.count({ where: { seekerId: user.id, day } });
      if (owners >= settings.limits.contactsPerDay) return false;
      await tx.contactEvent.create({ data: { seekerId: user.id, ownerId: l.userId, listingId: l.id, day } });
      await tx.listing.update({ where: { id }, data: { waClickCount: { increment: 1 } } });
      return true;
    });
    if (!allowed) {
      req.log.warn({ userId: user.id }, 'contact daily limit hit');
      await deps.redis.incr(`abuse:contact-limit:${user.id}:${day}`);
      throw tooMany('You have contacted many owners today. Try again tomorrow.', 'CONTACT_LIMIT');
    }

    track(deps, user.id, 'WHATSAPP_TAP', { listingId: l.id, otherUserId: l.userId });
    const phone = (l.whatsappPhone ?? l.user.phone).replace('+', '');
    const link = `${deps.env.PUBLIC_WEB_URL}/i/${l.shortId}`;
    const text = `Hi, I saw your "${l.title}" on Quickett Rentals (${link}). Is it available?`;
    return { whatsappUrl: `https://wa.me/${phone}?text=${encodeURIComponent(text)}` };
  });
}
