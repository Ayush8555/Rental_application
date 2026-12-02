import type { Env } from "../config/env.ts";

// Sends the login OTP by SMS. The code is generated and checked by our
// server (see modules/auth.ts); a provider only delivers it.
// Never log the code or the full number here.

export interface SmsOtp {
  // Dev only: every code is this value and nothing is sent.
  readonly fixedCode: string | null;
  send(e164: string, code: string): Promise<boolean>;
}

type FetchFn = typeof fetch;

// MSG91 "flow" API with a DLT-approved template that has an ##otp## variable.
class Msg91 implements SmsOtp {
  readonly fixedCode = null;
  constructor(
    private env: Env,
    private fetchFn: FetchFn,
  ) {}
  async send(e164: string, code: string) {
    try {
      const res = await this.fetchFn("https://control.msg91.com/api/v5/flow", {
        method: "POST",
        headers: {
          authkey: this.env.MSG91_AUTH_KEY ?? "",
          "content-type": "application/json",
          accept: "application/json",
        },
        body: JSON.stringify({
          template_id: this.env.MSG91_TEMPLATE_ID,
          short_url: "0",
          recipients: [{ mobiles: e164.replace(/^\+/, ""), otp: code }],
        }),
        signal: AbortSignal.timeout(8000),
      });
      return res.ok;
    } catch {
      return false;
    }
  }
}

// Development stand-in. Config refuses SMS_PROVIDER=dev on staging/production.
class DevSms implements SmsOtp {
  readonly fixedCode = "123456";
  async send() {
    return true;
  }
}

export function createSmsOtp(
  env: Env,
  fetchFn: FetchFn = fetch,
): SmsOtp | null {
  if (env.SMS_PROVIDER === "msg91") return new Msg91(env, fetchFn);
  if (env.SMS_PROVIDER === "dev") return new DevSms();
  return null;
}
