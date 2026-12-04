import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import type { FastifyInstance } from 'fastify';
import type { Deps } from '../../deps.ts';
import { actorOf, requireAdmin } from '../../plugins/admin-session.ts';
import { enforceLimit } from '../../plugins/limits.ts';
import { clearLocal } from '../../lib/cache.ts';
import { badRequest, notFound } from '../../lib/errors.ts';
import { parse } from '../../lib/validate.ts';
import { audit } from '../../services/audit.ts';
import { removeQuietly } from '../../services/storage.ts';
import type { Banner, Prisma } from '../../services/db.ts';
import { imageUrl } from '../serializers.ts';
import { idParams, pageQuery, paging } from './common.ts';

// W-17 Banners and posters. Every change is audited; the image goes through
// the same checks as listing photos (type sniffing, pixel limits, re-encode).

const IMAGE_KEY = /^banner\/[0-9a-f-]{36}\.webp$/;
const RAW_KEY = /^raw\/admin-banner\/[0-9a-f-]{36}$/;
const MAX_IMAGE_BYTES = 5_000_000;
const DAY_MS = 86_400_000;

const bannerBody = z
  .object({
    kind: z.enum(['BANNER', 'POSTER']),
    title: z.string().trim().min(3, 'At least 3 letters').max(60),
    message: z.string().trim().max(140).nullable(),
    ctaLabel: z.string().trim().max(20).nullable(),
    imageKey: z.string().regex(IMAGE_KEY, 'Upload the image again'),
    imageWidth: z.number().int().min(100).max(4000),
    imageHeight: z.number().int().min(100).max(4000),
    linkType: z.enum(['NONE', 'URL', 'CATEGORY', 'LISTING']),
    linkValue: z.string().trim().max(300).nullable(),
    cityId: z.uuid().nullable(),
    startsAt: z.iso.datetime(),
    endsAt: z.iso.datetime(),
    isActive: z.boolean(),
    sortOrder: z.number().int().min(0).max(999),
  })
  .strict()
  .superRefine((b, ctx) => {
    const start = Date.parse(b.startsAt);
    const end = Date.parse(b.endsAt);
    if (end <= start) ctx.addIssue({ code: 'custom', path: ['endsAt'], message: 'End must be after start' });
    if (end - start > 366 * DAY_MS) ctx.addIssue({ code: 'custom', path: ['endsAt'], message: 'Up to one year at a time' });
    if (b.linkType === 'NONE') return;
    const v = b.linkValue ?? '';
    if (b.linkType === 'URL') {
      let ok = false;
      try {
        const u = new URL(v);
        ok = u.protocol === 'https:' && !u.username && !u.password;
      } catch {
        ok = false;
      }
      if (!ok) ctx.addIssue({ code: 'custom', path: ['linkValue'], message: 'Use a full https:// link' });
    } else if (!z.uuid().safeParse(v).success) {
      ctx.addIssue({ code: 'custom', path: ['linkValue'], message: b.linkType === 'CATEGORY' ? 'Pick a category' : 'Paste the item id' });
    }
  });

type BannerInput = z.infer<typeof bannerBody>;

const listQuery = z
  .object({
    ...pageQuery,
    status: z.enum(['all', 'live', 'scheduled', 'ended', 'off']).default('all'),
    kind: z.enum(['BANNER', 'POSTER']).optional(),
  })
  .strict();

function statusWhere(status: z.infer<typeof listQuery>['status'], now: Date): Prisma.BannerWhereInput {
  switch (status) {
    case 'live':
      return { isActive: true, startsAt: { lte: now }, endsAt: { gt: now } };
    case 'scheduled':
      return { isActive: true, startsAt: { gt: now } };
    case 'ended':
      return { endsAt: { lte: now } };
    case 'off':
      return { isActive: false, endsAt: { gt: now } };
    default:
      return {};
  }
}

export function bannerStatus(b: Pick<Banner, 'isActive' | 'startsAt' | 'endsAt'>, now = new Date()) {
  if (b.endsAt <= now) return 'ENDED';
  if (!b.isActive) return 'OFF';
  return b.startsAt > now ? 'SCHEDULED' : 'LIVE';
}

async function serializeAdminBanner(deps: Deps, b: Banner) {
  return {
    id: b.id,
    kind: b.kind,
    title: b.title,
    message: b.message,
    ctaLabel: b.ctaLabel,
    imageKey: b.imageKey,
    imageUrl: await imageUrl(deps.storage, b.imageKey),
    imageWidth: b.imageWidth,
    imageHeight: b.imageHeight,
    linkType: b.linkType,
    linkValue: b.linkValue,
    cityId: b.cityId,
    startsAt: b.startsAt.toISOString(),
    endsAt: b.endsAt.toISOString(),
    isActive: b.isActive,
    sortOrder: b.sortOrder,
    views: b.views,
    clicks: b.clicks,
    status: bannerStatus(b),
    createdAt: b.createdAt.toISOString(),
    updatedAt: b.updatedAt.toISOString(),
  };
}

// What goes into the audit log: the fields an admin set, not counters.
const auditView = (b: Banner) => ({
  kind: b.kind,
  title: b.title,
  message: b.message,
  ctaLabel: b.ctaLabel,
  imageKey: b.imageKey,
  linkType: b.linkType,
  linkValue: b.linkValue,
  cityId: b.cityId,
  startsAt: b.startsAt.toISOString(),
  endsAt: b.endsAt.toISOString(),
  isActive: b.isActive,
  sortOrder: b.sortOrder,
});

export default async function adminBannerRoutes(app: FastifyInstance, deps: Deps) {
  const writeLimit = (adminId: string) => enforceLimit(deps, 'adm-banner', adminId, 60, 3600, 'Too many banner changes. Try again in a while.');

  // Links must point at things that exist, and the image must be one we made.
  async function check(b: BannerInput) {
    if (b.cityId && !(await deps.db.city.findUnique({ where: { id: b.cityId }, select: { id: true } }))) {
      throw badRequest('Pick a city from the list', 'VALIDATION_FAILED', { fields: { cityId: 'City not found' } });
    }
    if (b.linkType === 'CATEGORY' && !(await deps.db.category.findUnique({ where: { id: b.linkValue! }, select: { id: true } }))) {
      throw badRequest('That category does not exist', 'VALIDATION_FAILED', { fields: { linkValue: 'Category not found' } });
    }
    if (b.linkType === 'LISTING' && !(await deps.db.listing.findFirst({ where: { id: b.linkValue!, status: 'LIVE' }, select: { id: true } }))) {
      throw badRequest('That item is not live', 'VALIDATION_FAILED', { fields: { linkValue: 'Item not found or not live' } });
    }
    if (!(await deps.storage.get('photos', b.imageKey))) throw badRequest('Upload the image again', 'VALIDATION_FAILED', { fields: { imageKey: 'Image missing' } });
  }

  const data = (b: BannerInput) => ({
    kind: b.kind,
    title: b.title,
    message: b.message || null,
    ctaLabel: b.ctaLabel || null,
    imageKey: b.imageKey,
    imageWidth: b.imageWidth,
    imageHeight: b.imageHeight,
    linkType: b.linkType,
    linkValue: b.linkType === 'NONE' ? null : b.linkValue,
    cityId: b.cityId,
    startsAt: new Date(b.startsAt),
    endsAt: new Date(b.endsAt),
    isActive: b.isActive,
    sortOrder: b.sortOrder,
  });

  app.get('/admin/banners', { preHandler: requireAdmin }, async (req) => {
    const q = parse(listQuery, req.query);
    const where: Prisma.BannerWhereInput = { ...statusWhere(q.status, new Date()), ...(q.kind ? { kind: q.kind } : {}) };
    const [rows, total] = await Promise.all([
      deps.db.banner.findMany({ where, orderBy: [{ endsAt: 'desc' }, { sortOrder: 'asc' }], ...paging(q) }),
      deps.db.banner.count({ where }),
    ]);
    return { items: await Promise.all(rows.map((b) => serializeAdminBanner(deps, b))), total, page: q.page, pageSize: q.pageSize };
  });

  // Image: signed upload to a private raw key, then checked and re-encoded.
  app.post('/admin/banners/image-upload', { preHandler: requireAdmin }, async (req) => {
    await writeLimit(req.admin!.id);
    const body = parse(
      z.object({ contentType: z.enum(['image/png', 'image/jpeg', 'image/webp']), sizeBytes: z.number().int().min(100).max(MAX_IMAGE_BYTES) }).strict(),
      req.body,
    );
    const rawKey = `raw/admin-banner/${randomUUID()}`;
    const signed = await deps.storage.signPut('private', rawKey, body.contentType, 600, body.sizeBytes);
    return { ...signed, token: Buffer.from(rawKey).toString('base64url') };
  });

  app.post('/admin/banners/image-complete', { preHandler: requireAdmin }, async (req) => {
    await writeLimit(req.admin!.id);
    const { token } = parse(z.object({ token: z.string().max(200) }).strict(), req.body);
    const rawKey = Buffer.from(token, 'base64url').toString('utf8');
    if (!RAW_KEY.test(rawKey)) throw badRequest('Upload again', 'BAD_TOKEN');
    const raw = await deps.storage.get('private', rawKey);
    if (!raw) throw badRequest('Upload did not finish', 'NOT_UPLOADED');
    const { processImage } = await import('../../services/images.ts');
    const result = await processImage(raw, { maxSide: 1600, maxBytes: MAX_IMAGE_BYTES });
    await deps.storage.remove('private', rawKey);
    if ('reject' in result) throw badRequest('This file is not a valid image', result.reject);
    const key = `banner/${randomUUID()}.webp`;
    await deps.storage.put('photos', key, result.data, 'image/webp');
    return { imageKey: key, url: await imageUrl(deps.storage, key), width: result.width, height: result.height };
  });

  app.post('/admin/banners', { preHandler: requireAdmin }, async (req) => {
    await writeLimit(req.admin!.id);
    const body = parse(bannerBody, req.body);
    await check(body);
    const b = await deps.db.banner.create({ data: { ...data(body), createdById: req.admin!.id } });
    await audit(deps.db, actorOf(req), 'banner.create', 'Banner', b.id, null, auditView(b));
    clearLocal();
    return serializeAdminBanner(deps, b);
  });

  app.put('/admin/banners/:id', { preHandler: requireAdmin }, async (req) => {
    await writeLimit(req.admin!.id);
    const { id } = parse(idParams, req.params);
    const body = parse(bannerBody, req.body);
    const before = await deps.db.banner.findUnique({ where: { id } });
    if (!before) throw notFound('Banner not found');
    await check(body);
    const b = await deps.db.banner.update({ where: { id }, data: data(body) });
    if (before.imageKey !== b.imageKey) await removeQuietly(deps.storage, 'photos', before.imageKey, 'banner-image');
    await audit(deps.db, actorOf(req), 'banner.update', 'Banner', b.id, auditView(before), auditView(b));
    clearLocal();
    return serializeAdminBanner(deps, b);
  });

  // Quick on/off from the list.
  app.post('/admin/banners/:id/active', { preHandler: requireAdmin }, async (req) => {
    await writeLimit(req.admin!.id);
    const { id } = parse(idParams, req.params);
    const { isActive } = parse(z.object({ isActive: z.boolean() }).strict(), req.body);
    const before = await deps.db.banner.findUnique({ where: { id } });
    if (!before) throw notFound('Banner not found');
    const b = await deps.db.banner.update({ where: { id }, data: { isActive } });
    await audit(deps.db, actorOf(req), isActive ? 'banner.on' : 'banner.off', 'Banner', b.id, { isActive: before.isActive }, { isActive });
    clearLocal();
    return serializeAdminBanner(deps, b);
  });

  app.delete('/admin/banners/:id', { preHandler: requireAdmin }, async (req) => {
    await writeLimit(req.admin!.id);
    const { id } = parse(idParams, req.params);
    const before = await deps.db.banner.findUnique({ where: { id } });
    if (!before) throw notFound('Banner not found');
    await deps.db.banner.delete({ where: { id } });
    await removeQuietly(deps.storage, 'photos', before.imageKey, 'banner-image');
    await audit(deps.db, actorOf(req), 'banner.delete', 'Banner', id, auditView(before), null);
    clearLocal();
    return { ok: true };
  });
}
