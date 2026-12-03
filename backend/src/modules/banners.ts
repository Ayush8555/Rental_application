import { z } from 'zod';
import type { FastifyInstance } from 'fastify';
import type { Deps } from '../deps.ts';
import { local } from '../lib/cache.ts';
import { notFound } from '../lib/errors.ts';
import { parse } from '../lib/validate.ts';
import { enforceLimit } from '../plugins/limits.ts';
import type { Banner } from '../services/db.ts';
import { imageUrl } from './serializers.ts';

// Banners (home strip) and posters (one-time card) for the app.
// Only live ones: switched on, inside their dates, for all cities or this one.

export const MAX_BANNERS = 10;

export async function liveBanners(deps: Deps): Promise<Banner[]> {
  return local('banners:live', 15_000, () => {
    const now = new Date();
    return deps.db.banner.findMany({
      where: { isActive: true, startsAt: { lte: now }, endsAt: { gt: now } },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'desc' }],
      take: 200,
    });
  });
}

// Allow-list: what the app may see. No admin ids, counters or storage keys.
export async function serializePublicBanner(deps: Deps, b: Banner) {
  return {
    id: b.id,
    kind: b.kind,
    title: b.title,
    message: b.message,
    ctaLabel: b.ctaLabel,
    imageUrl: await imageUrl(deps.storage, b.imageKey),
    width: b.imageWidth,
    height: b.imageHeight,
    link: { type: b.linkType, value: b.linkType === 'NONE' ? null : b.linkValue },
  };
}

export default async function bannerRoutes(app: FastifyInstance, deps: Deps) {
  app.get('/banners', async (req, reply) => {
    const q = parse(z.object({ city: z.uuid() }).strict(), req.query);
    const now = Date.now();
    const rows = (await liveBanners(deps)).filter(
      (b) => (b.cityId === null || b.cityId === q.city) && b.startsAt.getTime() <= now && b.endsAt.getTime() > now,
    );
    const banners = rows.filter((b) => b.kind === 'BANNER').slice(0, MAX_BANNERS);
    // One poster at a time: the first by sort order.
    const poster = rows.find((b) => b.kind === 'POSTER');
    reply.header('Cache-Control', 'private, max-age=30');
    return {
      items: await Promise.all(banners.map((b) => serializePublicBanner(deps, b))),
      poster: poster ? await serializePublicBanner(deps, poster) : null,
    };
  });

  // Views and taps, for the admin's numbers. A phone counts once per banner
  // per day for views; taps are capped too. Nothing personal is stored.
  app.post('/banners/:id/events', async (req) => {
    const { id } = parse(z.object({ id: z.uuid() }).strict(), req.params);
    const { type } = parse(z.object({ type: z.enum(['view', 'click']) }).strict(), req.body);
    const who = req.deviceId ?? req.ip;
    await enforceLimit(deps, 'banner-ev', who, 120, 3600);
    const banner = (await liveBanners(deps)).find((b) => b.id === id);
    if (!banner) throw notFound('This banner has ended', 'BANNER_NOT_FOUND');
    const first = await deps.redis.set(`bn:${type}:${id}:${who}`, '1', 'EX', type === 'view' ? 86_400 : 60, 'NX');
    if (first === 'OK') {
      await deps.db.banner.update({ where: { id }, data: type === 'view' ? { views: { increment: 1 } } : { clicks: { increment: 1 } } });
    }
    return { ok: true };
  });
}
