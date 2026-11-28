import { z } from 'zod';
import type { FastifyInstance } from 'fastify';
import type { Deps } from '../../deps.ts';
import { requireAdmin } from '../../plugins/admin-session.ts';
import { notFound } from '../../lib/errors.ts';
import { parse } from '../../lib/validate.ts';
import india from '../../data/india-cities.json' with { type: 'json' };

// Indian states and their towns with coordinates, so admins pick a city
// instead of typing latitude/longitude. Static data shipped with the API
// (GeoNames, CC BY 4.0); no outside service is called.

type CityRow = [name: string, lat: number, lng: number];
const states = (india.states as Array<{ code: string; name: string; cities: CityRow[] }>).map((s) => ({
  ...s,
  lower: s.cities.map((c) => c[0].toLowerCase()),
}));

export default async function adminGeoRoutes(app: FastifyInstance, deps: Deps) {
  app.get('/admin/geo/states', { preHandler: requireAdmin }, async (_req, reply) => {
    reply.header('Cache-Control', 'private, max-age=86400');
    return { source: india.source, items: states.map((s) => ({ code: s.code, name: s.name, cities: s.cities.length })) };
  });

  app.get('/admin/geo/cities', { preHandler: requireAdmin }, async (req) => {
    const q = parse(z.object({ state: z.string().regex(/^\d{2}$/), q: z.string().trim().max(60).optional() }).strict(), req.query);
    const s = states.find((x) => x.code === q.state);
    if (!s) throw notFound('State not found');
    const term = q.q?.toLowerCase() ?? '';
    // Names that start with the text come first, then names that contain it.
    const starts: number[] = [];
    const contains: number[] = [];
    s.lower.forEach((n, i) => {
      if (!term || n.startsWith(term)) starts.push(i);
      else if (n.includes(term)) contains.push(i);
    });
    const hits = [...starts, ...contains];
    const existing = await deps.db.city.findMany({ where: { state: s.name }, select: { name: true } });
    const added = new Set(existing.map((c) => c.name.toLowerCase()));
    return {
      state: s.name,
      total: hits.length,
      items: hits.slice(0, 50).map((i) => {
        const [name, lat, lng] = s.cities[i]!;
        return { name, lat, lng, added: added.has(name.toLowerCase()) };
      }),
    };
  });
}
