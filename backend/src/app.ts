import { bumpSearchGen } from './lib/cache.ts';
import Fastify, { type FastifyInstance, type FastifyRequest } from 'fastify';
import cookie from '@fastify/cookie';
import cors from '@fastify/cors';
import formbody from '@fastify/formbody';
import helmet from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';
import type { Deps } from './deps.ts';
import { isLive } from './config/env.ts';
import { registerAdminSession } from './plugins/admin-session.ts';
import { registerStrictQuery } from './plugins/strict-query.ts';
import { registerUserAuth } from './plugins/auth.ts';
import { registerErrorHandler } from './plugins/errors.ts';
import { registerLocalStorage } from './plugins/local-storage.ts';
import { enforceLimit } from './plugins/limits.ts';

import authRoutes from './modules/auth.ts';
import meRoutes from './modules/me.ts';
import catalogueRoutes from './modules/catalogue.ts';
import uploadRoutes from './modules/uploads.ts';
import listingRoutes from './modules/listings.ts';
import engagementRoutes from './modules/engagement.ts';
import notificationRoutes from './modules/notifications.ts';
import requestRoutes from './modules/requests.ts';
import planRoutes from './modules/plans.ts';
import paymentRoutes from './modules/payments.ts';
import referralRoutes from './modules/referral.ts';
import chatRoutes from './modules/chat.ts';
import rentalRoutes from './modules/rentals.ts';
import trustRoutes from './modules/trust.ts';
import listerMoneyRoutes from './modules/lister-money.ts';
import shopRoutes from './modules/shops.ts';
import idVerificationRoutes from './modules/id-verification.ts';
import shareCardRoutes from './modules/share-card.ts';
import adminAuthRoutes from './modules/admin/auth.ts';
import adminCatalogueRoutes from './modules/admin/catalogue.ts';
import adminModerationRoutes from './modules/admin/moderation.ts';
import adminUserRoutes from './modules/admin/users.ts';
import adminPlanRoutes from './modules/admin/plans.ts';
import adminPaymentRoutes from './modules/admin/payments.ts';
import adminCouponRoutes from './modules/admin/coupons.ts';
import adminReferralRoutes from './modules/admin/referrals.ts';
import adminOpsRoutes from './modules/admin/ops.ts';
import adminGeoRoutes from './modules/admin/geo.ts';
import adminBannerRoutes from './modules/admin/banners.ts';
import adminActivityRoutes from './modules/admin/activity.ts';
import bannerRoutes from './modules/banners.ts';
import alertRoutes from './modules/alerts.ts';
import adminRentalIssueRoutes from './modules/admin/rental-issues.ts';
import publicPages from './public-pages/routes.ts';

// Log redaction: none of these may ever reach the log files (section 21).
const REDACT = [
  'req.headers.authorization',
  'req.headers.cookie',
  'req.headers["x-firebase-appcheck"]',
  'req.headers["x-csrf-token"]',
  'res.headers["set-cookie"]',
  '*.idToken',
  '*.refreshToken',
  '*.accessToken',
  '*.password',
  '*.newPassword',
  '*.currentPassword',
  '*.phoneToken',
  '*.phone',
  '*.utr',
  '*.code',
];

// Path parts that are secrets by themselves: signed document links and push
// tokens. Query strings are dropped entirely (ws ?ticket=, signed URLs).
const SECRET_PATHS: RegExp[] = [/^(\/docs\/)[^/]+/, /^(\/devices\/)[^/]+/];

/** The URL as it may appear in logs: no query string, no secret path parts. */
export function logUrl(url: string): string {
  let path = url.split(/[?#]/)[0] ?? '';
  for (const re of SECRET_PATHS) path = path.replace(re, '$1[redacted]');
  return path;
}

const ENCODED_UNRESERVED = /%(?:[46][1-9a-f]|[57][0-9a]|3[0-9]|2[de]|5f|7e)/i;

const hopCount = (n: number) => (_addr: string, hop: number) => hop < n;

export async function buildApp(deps: Deps, opts: { logger?: boolean } = {}): Promise<FastifyInstance> {
  const { env } = deps;
  const app = Fastify({
    logger:
      opts.logger === false
        ? false
        : {
            level: env.LOG_LEVEL,
            redact: { paths: REDACT, censor: '[redacted]' },
            // Only the parts listed in section 21: id, route, status, time, ip.
            serializers: {
              req: (r: FastifyRequest) => ({
                id: r.id,
                method: r.method,
                url: logUrl(r.url),
                ip: r.ip,
                appVersion: r.headers['x-app-version'],
              }),
              res: (r: { statusCode: number }) => ({ statusCode: r.statusCode }),
            },
          },
    // A hop count trusts only the nearest N proxies (Caddy alone = 1).
    trustProxy: typeof env.TRUST_PROXY === 'number' ? hopCount(env.TRUST_PROXY) : env.TRUST_PROXY,
    bodyLimit: 1024 * 1024,
    requestIdHeader: false,
    genReqId: () => crypto.randomUUID(),
    routerOptions: { ignoreTrailingSlash: true, maxParamLength: 200 },
  });

  app.addHook('onRequest', async (req, reply) => {
    reply.header('X-Request-Id', req.id);
    // No client needs to percent-encode letters, digits or "-._~" in a path;
    // doing so only hides a path from prefix checks ("/%61dmin").
    if (ENCODED_UNRESERVED.test(req.url.split('?')[0] ?? '')) {
      return reply.status(400).send({ error: { code: 'BAD_PATH', message: 'The request could not be read' } });
    }
  });

  await app.register(helmet, {
    // API answers JSON; the few HTML pages use only our own CSS/JS.
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'"],
        imgSrc: ["'self'", 'data:', 'https:'],
        connectSrc: ["'self'"],
        frameAncestors: ["'none'"],
        formAction: ["'self'"],
        baseUri: ["'none'"],
        objectSrc: ["'none'"],
      },
    },
    frameguard: { action: 'deny' },
    hsts: isLive(env) ? { maxAge: 31_536_000, includeSubDomains: true, preload: false } : false,
    referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
    crossOriginResourcePolicy: { policy: 'same-site' },
  });
  app.addHook('onSend', async (_req, reply) => {
    reply.header('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=()');
  });

  await app.register(cors, {
    // Only the admin site may call us from a browser. The app is not a browser.
    origin: (origin, cb) => {
      const devApp = !isLive(env) && env.DEV_APP_ORIGIN !== '' && origin === env.DEV_APP_ORIGIN;
      cb(null, origin && (origin === env.ADMIN_ORIGIN || devApp) ? origin : false);
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
    allowedHeaders: ['Content-Type', 'X-CSRF-Token', 'Idempotency-Key', 'Authorization', 'X-Device-Id', 'X-App-Version', 'X-Firebase-AppCheck'],
    maxAge: 600,
  });
  await app.register(cookie, { secret: env.ADMIN_SESSION_SECRET });
  await app.register(formbody);
  // Signed-in people are counted per account, not per address: in India many
  // phones share one mobile carrier IP (CGNAT), so a per-IP cap would block a
  // whole neighbourhood at once. Signed-out requests are still counted per IP.
  // Runs after the auth hooks (preHandler) so it knows who is asking.
  await app.register(rateLimit, {
    global: true,
    hook: 'preHandler',
    max: (req) => (req.user || req.admin ? env.RATE_LIMIT_USER_PER_MIN : env.RATE_LIMIT_GLOBAL_PER_MIN),
    timeWindow: '1 minute',
    redis: deps.redis,
    nameSpace: 'rl-global:',
    keyGenerator: (req) => (req.user ? `u:${req.user.id}` : req.admin ? `a:${req.admin.id}` : `ip:${req.ip}`),
    skipOnError: false,
  });

  // Any successful write that can change search results makes cached search
  // pages stale straight away (see lib/cache.ts).
  const searchWrites = /^\/(listings|me|payments|subscriptions|blocks|admin\/(listings|cities|categories|users|payments|reports|plans|subscriptions))(\/|\?|$)/;
  // onSend runs before the reply leaves, so the next request already sees fresh results.
  app.addHook('onSend', async (req, reply, payload) => {
    if (req.method !== 'GET' && reply.statusCode < 400 && searchWrites.test(req.url)) await bumpSearchGen(deps.redis);
    return payload;
  });

  registerErrorHandler(app);
  registerStrictQuery(app);
  // Flood guard per IP, before any token or session is looked up. Set high
  // enough for many real phones behind one carrier IP; the normal cap above
  // (per account or per IP) does the everyday limiting.
  app.addHook('onRequest', async (req) => {
    if (req.url === '/health') return;
    await enforceLimit(deps, 'ip-flood', req.ip, env.RATE_LIMIT_IP_FLOOD_PER_MIN, 60);
  });
  registerUserAuth(app, deps);
  registerAdminSession(app, deps);
  registerLocalStorage(app, deps);

  app.get('/health', { config: { rateLimit: false } }, async () => {
    await deps.db.$queryRaw`SELECT 1`;
    await deps.redis.ping();
    return { ok: true };
  });

  for (const routes of [
    authRoutes, meRoutes, catalogueRoutes, uploadRoutes, listingRoutes, engagementRoutes, notificationRoutes, requestRoutes,
    planRoutes, paymentRoutes, referralRoutes, shopRoutes, idVerificationRoutes, shareCardRoutes, chatRoutes, rentalRoutes, trustRoutes, listerMoneyRoutes,
    adminAuthRoutes, adminCatalogueRoutes, adminModerationRoutes, adminUserRoutes, adminPlanRoutes, adminPaymentRoutes,
    adminCouponRoutes, adminOpsRoutes, adminGeoRoutes, adminReferralRoutes, adminBannerRoutes, adminActivityRoutes, adminRentalIssueRoutes, bannerRoutes, alertRoutes, publicPages,
  ]) {
    await app.register(async (scope) => routes(scope, deps));
  }

  return app;
}
