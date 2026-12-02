import type { Env } from "../config/env.ts";
import { normalisePhone } from "../lib/phone.ts";

// Truecaller 1-tap login (OAuth 2.0 + PKCE, Android SDK 3.x).
// The app gets an authorization code from Truecaller's consent sheet; the
// server swaps it for an access token and reads the verified number from
// /userinfo. Nothing from the app is trusted except the code and verifier.
// There is no client secret: PKCE plus the public client id is the design.

export interface Truecaller {
  readonly enabled: boolean;
  // Returns the verified +91 number, or null for anything that did not work.
  verify(
    authorizationCode: string,
    codeVerifier: string,
  ): Promise<string | null>;
}

type FetchFn = typeof fetch;

class TruecallerOAuth implements Truecaller {
  readonly enabled: boolean;
  constructor(
    private env: Env,
    private fetchFn: FetchFn,
  ) {
    this.enabled = env.TRUECALLER_CLIENT_ID.length > 0;
  }

  async verify(
    authorizationCode: string,
    codeVerifier: string,
  ): Promise<string | null> {
    if (!this.enabled) return null;
    const base = this.env.TRUECALLER_OAUTH_URL.replace(/\/$/, "");
    try {
      const tokenRes = await this.fetchFn(`${base}/v1/token`, {
        method: "POST",
        headers: { "content-type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          grant_type: "authorization_code",
          client_id: this.env.TRUECALLER_CLIENT_ID,
          code: authorizationCode,
          code_verifier: codeVerifier,
        }),
        signal: AbortSignal.timeout(8000),
      });
      if (!tokenRes.ok) return null;
      const token = (await tokenRes.json()) as { access_token?: unknown };
      if (typeof token.access_token !== "string" || !token.access_token)
        return null;

      const infoRes = await this.fetchFn(`${base}/v1/userinfo`, {
        headers: { authorization: `Bearer ${token.access_token}` },
        signal: AbortSignal.timeout(8000),
      });
      if (!infoRes.ok) return null;
      const info = (await infoRes.json()) as { phone_number?: unknown };
      const raw =
        typeof info.phone_number === "number"
          ? String(info.phone_number)
          : info.phone_number;
      if (typeof raw !== "string") return null;
      return normalisePhone(
        raw.replace(/^\+/, "").startsWith("91")
          ? `+${raw.replace(/^\+/, "")}`
          : raw,
      );
    } catch {
      // Timeouts, bad JSON, network: the app falls back to SMS OTP.
      return null;
    }
  }
}

export function createTruecaller(
  env: Env,
  fetchFn: FetchFn = fetch,
): Truecaller {
  return new TruecallerOAuth(env, fetchFn);
}
