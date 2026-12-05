import type { FastifyInstance, FastifyRequest } from 'fastify';
import { badRequest } from '../lib/errors.ts';

// Rule 1: every query string is validated and unknown fields are refused.
// Routes below read a query and check it themselves with a strict Zod schema
// ('self'), or take only the listed keys. Every other route takes no query at
// all: any key gives a 400. A new route that reads req.query must be added
// here, or its query is refused (the test in pentest-fixes.test.ts goes over
// every registered route).
const QUERY_ROUTES: Record<string, 'self' | readonly string[]> = {
  'GET /me/earnings': 'self',
  'GET /listings/mine': 'self',
  'GET /listings': 'self',
  'GET /listings/featured': 'self',
  'GET /listings/deposit-suggestion': 'self',
  'GET /me/recently-viewed': 'self',
  'GET /listings/cards': 'self',
  'GET /listings/:id/similar': 'self',
  'GET /listings/:id': 'self',
  'GET /favorites': 'self',
  'GET /alerts/mine': 'self',
  'GET /chats': 'self',
  'GET /chats/:id/messages': 'self',
  'GET /ws': ['ticket'],
  'GET /banners': 'self',
  'GET /notifications': 'self',
  'GET /users/:id/reviews': 'self',
  'GET /rentals': 'self',
  'GET /listings/:id/booked': 'self',
  'GET /listings/:id/blocks': 'self',
  'GET /admin/users': 'self',
  'GET /admin/payments': 'self',
  'GET /admin/rental-issues': 'self',
  'GET /admin/rental-issues/:id': 'self',
  'GET /admin/cities': 'self',
  'GET /admin/areas': 'self',
  'GET /admin/categories': 'self',
  'GET /admin/audit': 'self',
  'GET /admin/users/:id/activity': 'self',
  'GET /admin/users/:id/interests': 'self',
  'GET /admin/users/:id/chats': 'self',
  'GET /admin/geo/cities': 'self',
  'GET /admin/banners': 'self',
  'GET /admin/dashboard': 'self',
  'GET /admin/insights': 'self',
  'GET /admin/id-verifications': 'self',
  'GET /admin/referrals': 'self',
  'GET /admin/listings': 'self',
  'GET /admin/reports': 'self',
  'GET /admin/plan-requests': 'self',
  'GET /_local-storage/object': ['b', 'k', 'exp', 'sig'],
  'PUT /_local-storage/object': ['b', 'k', 'exp', 'sig'],
};

// Web pages people open from shared links. Ad and app trackers add these to
// links; they are dropped instead of showing the person an error.
const HTML_PAGES = new Set(['/', '/privacy', '/terms', '/delete-account', '/i/:shortId', '/s/:shortId', '/r/:code']);
const TRACKING = /^(?:utm_[a-z0-9_]{1,30}|fbclid|gclid|gbraid|wbraid|igshid|igsh|mc_cid|mc_eid|si|ref_src|_branch_match_id)$/i;

const PROTO_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

export function queryRule(method: string, url: string | undefined) {
  const m = method === 'HEAD' ? 'GET' : method;
  return url ? QUERY_ROUTES[`${m} ${url}`] : undefined;
}

const ROUTES = new WeakMap<FastifyInstance, Array<{ method: string; url: string }>>();
/** Every route registered after the hook (for tests that go over all routes). */
export const registeredRoutes = (app: FastifyInstance) => ROUTES.get(app) ?? [];

export function registerStrictQuery(app: FastifyInstance) {
  const list: Array<{ method: string; url: string }> = [];
  ROUTES.set(app, list);
  app.addHook('onRoute', (r) => {
    for (const method of [r.method].flat()) list.push({ method, url: r.url });
  });
  app.addHook('preValidation', async (req: FastifyRequest) => {
    const url = req.routeOptions.url;
    if (!url) return; // no route matched: the 404 handler answers
    const query = req.query as Record<string, unknown>;
    let keys = Object.keys(query ?? {});
    if (!keys.length) return;
    // Never valid anywhere, also on routes that check their own query.
    const bad = keys.filter((k) => PROTO_KEYS.has(k));
    if (bad.length) {
      throw badRequest('Please check the details and try again', 'VALIDATION', { fields: Object.fromEntries(bad.map((k) => [k, 'not allowed'])) });
    }
    if (HTML_PAGES.has(url)) {
      for (const k of keys) if (TRACKING.test(k)) delete query[k];
      keys = Object.keys(query);
      if (!keys.length) return;
    }
    const rule = queryRule(req.method, url);
    if (rule === 'self') return; // the route parses it with a strict schema
    const allowed = rule ?? [];
    const extra = keys.filter((k) => !allowed.includes(k));
    if (extra.length) {
      throw badRequest('Please check the details and try again', 'VALIDATION', { fields: Object.fromEntries(extra.map((k) => [k.slice(0, 40), 'not allowed'])) });
    }
  });
}
