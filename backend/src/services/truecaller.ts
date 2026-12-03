import type { Env } from '../config/env.ts';
import { normalisePhone } from '../lib/phone.ts';

// Truecaller sign-in. Nothing from the app is trusted except a code or token
// that the server itself checks with Truecaller.
//
// 1. Truecaller users (OAuth 2.0 + PKCE, Android SDK 3.x): the app gets an
//    authorization code from the consent sheet; we swap it for an access
//    token and read the verified number from /userinfo. No client secret
//    exists for this flow: PKCE plus the public client id is the design.
// 2. Everyone else on Android: Truecaller checks the number with a missed
//    call or its own SMS code (free) and the SDK gives the app an access
//    token; we ask Truecaller which number that token belongs to.

export interface Truecaller {
  readonly enabled: boolean;
  // Both return the verified +91 number, or null for anything that did not work.
  verify(authorizationCode: string, codeVerifier: string): Promise<string | null>;
  verifyNumberToken(accessToken: string): Promise<string | null>;
}

type FetchFn = typeof fetch;

function toE164(value: unknown): string | null {
  const raw = typeof value === 'number' ? String(value) : value;
  if (typeof raw !== 'string') return null;
  const digits = raw.replace(/^\+/, '');
  return normalisePhone(digits.startsWith('91') ? `+${digits}` : digits);
}

class TruecallerApi implements Truecaller {
  readonly enabled: boolean;
  constructor(
    private env: Env,
    private fetchFn: FetchFn,
  ) {
    this.enabled = env.TRUECALLER_CLIENT_ID.length > 0;
  }

  async verify(authorizationCode: string, codeVerifier: string): Promise<string | null> {
    if (!this.enabled) return null;
    const base = this.env.TRUECALLER_OAUTH_URL.replace(/\/$/, '');
    try {
      const tokenRes = await this.fetchFn(`${base}/v1/token`, {
        method: 'POST',
        headers: { 'content-type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          grant_type: 'authorization_code',
          client_id: this.env.TRUECALLER_CLIENT_ID,
          code: authorizationCode,
          code_verifier: codeVerifier,
        }),
        signal: AbortSignal.timeout(8000),
      });
      if (!tokenRes.ok) return null;
      const token = (await tokenRes.json()) as { access_token?: unknown };
      if (typeof token.access_token !== 'string' || !token.access_token) return null;

      const infoRes = await this.fetchFn(`${base}/v1/userinfo`, {
        headers: { authorization: `Bearer ${token.access_token}` },
        signal: AbortSignal.timeout(8000),
      });
      if (!infoRes.ok) return null;
      const info = (await infoRes.json()) as { phone_number?: unknown };
      return toE164(info.phone_number);
    } catch {
      // Timeouts, bad JSON, network: the app offers the other way in.
      return null;
    }
  }

  async verifyNumberToken(accessToken: string): Promise<string | null> {
    if (!this.enabled) return null;
    const base = this.env.TRUECALLER_VERIFY_URL.replace(/\/$/, '');
    try {
      const res = await this.fetchFn(`${base}/v1/otp/client/installation/phoneNumberDetail/${encodeURIComponent(accessToken)}`, {
        headers: { clientId: this.env.TRUECALLER_CLIENT_ID, accept: 'application/json' },
        signal: AbortSignal.timeout(8000),
      });
      if (!res.ok) return null;
      const body = (await res.json()) as { phoneNumber?: unknown; countryCode?: unknown };
      if (body.countryCode !== undefined && body.countryCode !== 'IN') return null;
      return toE164(body.phoneNumber);
    } catch {
      return null;
    }
  }
}

export function createTruecaller(env: Env, fetchFn: FetchFn = fetch): Truecaller {
  return new TruecallerApi(env, fetchFn);
}
