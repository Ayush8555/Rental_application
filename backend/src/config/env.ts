import { isIP } from 'node:net';
import { z } from 'zod';

const bool = z
  .enum(['true', 'false', '1', '0'])
  .transform((v) => v === 'true' || v === '1');

// How many proxies in front of the API may set X-Forwarded-For.
//   false / 0      : none, req.ip is the socket address (default)
//   1, 2, ...      : that many hops (Caddy alone = 1)
//   a,b/24,...     : only these proxy addresses or CIDRs
//   true           : trust anything; development and test only
const trustProxy = z
  .string()
  .trim()
  .default('false')
  .transform((v): boolean | number | string[] => {
    if (v === 'false' || v === '0' || v === '') return false;
    if (v === 'true') return true;
    if (/^\d{1,2}$/.test(v)) return Number(v);
    return v.split(',').map((s) => s.trim()).filter(Boolean);
  });

/** Allow-list entries that let the whole internet in. */
export const OPEN_TO_ALL = new Set(['0.0.0.0/0', '::/0', '0.0.0.0', '::', '*']);

/**
 * True when an allow-list entry is not a valid IP/CIDR, or covers too much of
 * the internet to count as an office or VPN range: IPv4 wider than /16 or IPv6
 * wider than /32. Splitting the internet into halves ("0.0.0.0/1,128.0.0.0/1")
 * is caught too, because each half is far wider than that.
 */
export function tooBroadEntry(entry: string): boolean {
  const [addr = '', bits, extra] = entry.split('/');
  if (extra !== undefined) return true;
  const v = isIP(addr);
  if (v !== 4 && v !== 6) return true;
  if (v === 4 && (addr === '0.0.0.0')) return true;
  if (v === 6 && /^[0:]+$/.test(addr)) return true;
  if (bits === undefined) return false;
  if (!/^\d{1,3}$/.test(bits)) return true;
  const n = Number(bits);
  return v === 4 ? n < 16 || n > 32 : n < 32 || n > 128;
}

const schema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'staging', 'production']).default('development'),
    PORT: z.coerce.number().int().default(4000),
    HOST: z.string().default('0.0.0.0'),
    APP_BASE_URL: z.url().default('http://localhost:4000'),
    PUBLIC_WEB_URL: z.url().default('http://localhost:4000'),
    ADMIN_ORIGIN: z.url().default('http://localhost:5173'),
    // Development only: lets the Flutter app run in a browser (flutter run -d chrome).
    DEV_APP_ORIGIN: z.string().default(''),
    TRUST_PROXY: trustProxy,

    DATABASE_URL: z.string().min(1),
    REDIS_URL: z.string().default('redis://localhost:6379'),

    JWT_ACCESS_SECRET: z.string().min(32),
    JWT_ISSUER: z.string().default('rentnook-api'),
    JWT_AUDIENCE: z.string().default('rentnook-app'),
    REFRESH_TOKEN_PEPPER: z.string().min(32),
    ADMIN_SESSION_SECRET: z.string().min(32),
    CSRF_SECRET: z.string().min(32),
    // 32 bytes, base64. Encrypts admin TOTP secrets at rest.
    TOTP_ENC_KEY: z.string().min(40),
    // 32 random bytes, base64. Encrypts chat messages at rest. Required on staging/production.
    CHAT_DATA_KEY: z.string().min(40).optional(),
    // Signs local-storage URLs (dev only) and share-card links.
    URL_SIGNING_SECRET: z.string().min(32),

    // "dev" accepts fake tokens like dev:+919812345678. Refused in production.
    AUTH_PROVIDER: z.enum(['firebase', 'dev']).default('dev'),
    FIREBASE_PROJECT_ID: z.string().optional(),
    FIREBASE_SERVICE_ACCOUNT_JSON: z.string().optional(),
    APP_CHECK_ENFORCE: bool.default(false),

    // Truecaller 1-tap login. Public OAuth client id from the Truecaller
    // console (no secret exists for this flow). Empty turns the button off.
    TRUECALLER_CLIENT_ID: z.string().max(100).default(''),
    TRUECALLER_OAUTH_URL: z.url().default('https://oauth-account-noneu.truecaller.com'),
    // Checks the token from Truecaller's missed-call / SMS check for people without the app.
    TRUECALLER_VERIFY_URL: z.url().default('https://sdk-otp-verification-noneu.truecaller.com'),
    // SMS OTP checked by our own server. "dev" never sends and accepts 123456;
    // refused on staging/production. "off" leaves only Firebase/Truecaller.
    SMS_PROVIDER: z.enum(['msg91', 'dev', 'off']).default('dev'),
    MSG91_AUTH_KEY: z.string().optional(),
    MSG91_TEMPLATE_ID: z.string().optional(),
    // Google Play review login: one test number whose OTP is fixed and never sent by SMS.
    // Set both or neither; turn it off (empty) after review. The code is a secret.
    REVIEW_LOGIN_PHONE: z.string().regex(/^[6-9]\d{9}$/, '10-digit Indian mobile number').optional().or(z.literal('').transform(() => undefined)),
    REVIEW_LOGIN_CODE: z.string().regex(/^\d{6}$/, '6 digits').optional().or(z.literal('').transform(() => undefined)),

    STORAGE_DRIVER: z.enum(['s3', 'local']).default('local'),
    STORAGE_LOCAL_DIR: z.string().default('./.data/storage'),
    STORAGE_ENDPOINT: z.string().optional(),
    STORAGE_REGION: z.string().default('ap-south-1'),
    STORAGE_KEY: z.string().optional(),
    STORAGE_SECRET: z.string().optional(),
    STORAGE_FORCE_PATH_STYLE: bool.default(false),
    BUCKET_PHOTOS: z.string().default('photos-dev'),
    BUCKET_PRIVATE_DOCS: z.string().default('private-docs-dev'),

    PUSH_PROVIDER: z.enum(['fcm', 'log']).default('log'),
    CAPTCHA_PROVIDER: z.enum(['turnstile', 'off']).default('off'),
    TURNSTILE_SECRET: z.string().optional(),
    TURNSTILE_SITE_KEY: z.string().optional(),

    // Firebase web config for the public delete-account page.
    FIREBASE_WEB_API_KEY: z.string().optional(),
    FIREBASE_WEB_AUTH_DOMAIN: z.string().optional(),

    ANDROID_PACKAGE: z.string().default('in.rentnook.app'),
    ANDROID_CERT_SHA256: z.string().default(''),
    PLAY_STORE_URL: z.string().default('https://play.google.com/store/apps/details?id=in.rentnook.app'),

    // Comma separated IPs or CIDRs allowed to call /admin/*. Required in production.
    ADMIN_IP_ALLOWLIST: z.string().default(''),
    SENTRY_DSN_BACKEND: z.string().optional(),
    // Scaling: API processes per container, and database connections per process.
    // Keep WEB_CONCURRENCY x DB_POOL_MAX (+ worker) under Postgres max_connections.
    WEB_CONCURRENCY: z.coerce.number().int().min(1).max(16).default(1),
    DB_POOL_MAX: z.coerce.number().int().min(2).max(100).default(10),
    LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),

    RATE_LIMIT_GLOBAL_PER_MIN: z.coerce.number().int().default(100),
    RATE_LIMIT_AUTH_IP_PER_MIN: z.coerce.number().int().default(10),
    RATE_LIMIT_AUTH_DEVICE_PER_MIN: z.coerce.number().int().default(5),
    RATE_LIMIT_SEARCH_PER_MIN: z.coerce.number().int().default(60),
    // "Is this number registered?" checks. Per IP is loose because many phones share a mobile carrier's IP.
    RATE_LIMIT_PHONE_CHECK_DEVICE_PER_HOUR: z.coerce.number().int().positive().default(20),
    RATE_LIMIT_PHONE_CHECK_IP_PER_HOUR: z.coerce.number().int().positive().default(100),
    // Wrong passwords at /auth/login, counted per phone (device id) and per IP +
    // number in 15 minutes. Both trip before the 5-try account lock, so one
    // stranger cannot lock someone else's account. Per IP overall is looser
    // (many phones share a mobile carrier's IP).
    LOGIN_FAILS_PER_DEVICE: z.coerce.number().int().positive().default(4),
    LOGIN_FAILS_PER_IP_PHONE: z.coerce.number().int().positive().default(4),
    LOGIN_FAILS_PER_IP_PER_HOUR: z.coerce.number().int().positive().default(30),
    // Backstop on every write (POST/PUT/PATCH/DELETE) per signed-in person and per
    // admin, on top of each route's own tighter limit.
    RATE_LIMIT_USER_WRITES_PER_HOUR: z.coerce.number().int().positive().default(1000),
    RATE_LIMIT_ADMIN_WRITES_PER_HOUR: z.coerce.number().int().positive().default(1000),
  })
  .superRefine((env, ctx) => {
    if (!!env.REVIEW_LOGIN_PHONE !== !!env.REVIEW_LOGIN_CODE) {
      ctx.addIssue({ code: 'custom', path: ['REVIEW_LOGIN_CODE'], message: 'set REVIEW_LOGIN_PHONE and REVIEW_LOGIN_CODE together' });
    }
    if (env.REVIEW_LOGIN_CODE && isWeakCode(env.REVIEW_LOGIN_CODE)) {
      ctx.addIssue({ code: 'custom', path: ['REVIEW_LOGIN_CODE'], message: 'too easy to guess; use 6 random digits' });
    }
    const live = env.NODE_ENV === 'production' || env.NODE_ENV === 'staging';
    if (!live) return;
    if (env.DEV_APP_ORIGIN) {
      ctx.addIssue({ code: 'custom', path: ['DEV_APP_ORIGIN'], message: 'development only' });
    }
    if (env.AUTH_PROVIDER !== 'firebase') {
      ctx.addIssue({ code: 'custom', path: ['AUTH_PROVIDER'], message: 'must be firebase outside dev/test' });
    }
    if (env.SMS_PROVIDER === 'dev') {
      ctx.addIssue({ code: 'custom', path: ['SMS_PROVIDER'], message: 'must be msg91 or off outside dev/test' });
    }
    if (env.SMS_PROVIDER === 'msg91' && (!env.MSG91_AUTH_KEY || !env.MSG91_TEMPLATE_ID)) {
      ctx.addIssue({ code: 'custom', path: ['MSG91_AUTH_KEY'], message: 'MSG91_AUTH_KEY and MSG91_TEMPLATE_ID are required' });
    }
    if (env.STORAGE_DRIVER !== 's3') {
      ctx.addIssue({ code: 'custom', path: ['STORAGE_DRIVER'], message: 'must be s3 outside dev/test' });
    }
    if (!env.CHAT_DATA_KEY) {
      ctx.addIssue({ code: 'custom', path: ['CHAT_DATA_KEY'], message: 'required' });
    }
    if (!env.FIREBASE_PROJECT_ID) {
      ctx.addIssue({ code: 'custom', path: ['FIREBASE_PROJECT_ID'], message: 'required' });
    }
    if (env.TRUST_PROXY === true) {
      ctx.addIssue({ code: 'custom', path: ['TRUST_PROXY'], message: 'true trusts any X-Forwarded-For; use the hop count (1 behind Caddy) or the proxy address' });
    }
    if (env.NODE_ENV === 'production') {
      const allow = env.ADMIN_IP_ALLOWLIST.split(',').map((x) => x.trim()).filter(Boolean);
      if (!allow.length || allow.some((x) => OPEN_TO_ALL.has(x))) {
        ctx.addIssue({ code: 'custom', path: ['ADMIN_IP_ALLOWLIST'], message: 'list the office/VPN addresses that may use the admin panel' });
      } else if (allow.some(tooBroadEntry)) {
        ctx.addIssue({ code: 'custom', path: ['ADMIN_IP_ALLOWLIST'], message: 'each entry must be an IP or a CIDR no wider than /16 (IPv4) or /32 (IPv6)' });
      }
      if (!env.APP_CHECK_ENFORCE) {
        ctx.addIssue({ code: 'custom', path: ['APP_CHECK_ENFORCE'], message: 'must be true in production' });
      }
      if (env.PUSH_PROVIDER !== 'fcm') {
        ctx.addIssue({ code: 'custom', path: ['PUSH_PROVIDER'], message: 'must be fcm in production' });
      }
      if (env.CAPTCHA_PROVIDER !== 'turnstile') {
        ctx.addIssue({ code: 'custom', path: ['CAPTCHA_PROVIDER'], message: 'must be turnstile in production' });
      }
    }
    for (const k of ['JWT_ACCESS_SECRET', 'REFRESH_TOKEN_PEPPER', 'ADMIN_SESSION_SECRET', 'CSRF_SECRET'] as const) {
      if (env[k].includes('change-me') || env[k].length < 64) {
        ctx.addIssue({ code: 'custom', path: [k], message: 'use a random value of 64+ characters' });
      }
    }
  });

export type Env = z.infer<typeof schema>;

export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const parsed = schema.safeParse(source);
  if (!parsed.success) {
    // Print names only. Values may be secrets.
    const problems = parsed.error.issues.map((i) => `  ${i.path.join('.')}: ${i.message}`).join('\n');
    throw new Error(`Invalid environment:\n${problems}`);
  }
  return parsed.data;
}

/** Same digit six times, or a straight run like 123456 / 987654. */
export function isWeakCode(code: string) {
  const d = code.split('').map(Number);
  const steps = d.slice(1).map((x, i) => x - d[i]!);
  return steps.every((x) => x === 0) || steps.every((x) => x === 1) || steps.every((x) => x === -1);
}

export const isLive = (env: Env) => env.NODE_ENV === 'production' || env.NODE_ENV === 'staging';
