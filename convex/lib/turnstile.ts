import { fail } from "./errors";

// Cloudflare Turnstile server-side verification (actions only — uses fetch).
// Dev uses Cloudflare's always-pass test secret; production sets the real secret.
const VERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";

type SiteverifyResponse = { success: boolean; "error-codes"?: string[]; action?: string; hostname?: string };

export async function verifyTurnstile(
  secret: string,
  token: unknown,
  opts: { expectedAction?: string; remoteIp?: string } = {},
): Promise<void> {
  if (typeof token !== "string" || token.length < 10 || token.length > 2048) {
    fail("CAPTCHA_FAILED", "Please complete the security check and try again.");
  }
  const body = new URLSearchParams({ secret, response: token });
  if (opts.remoteIp) body.set("remoteip", opts.remoteIp);
  let result: SiteverifyResponse;
  try {
    const res = await fetch(VERIFY_URL, { method: "POST", body });
    result = (await res.json()) as SiteverifyResponse;
  } catch {
    fail("CAPTCHA_FAILED", "We couldn't run the security check. Please try again.");
  }
  if (!result.success) fail("CAPTCHA_FAILED", "The security check failed or expired. Please try again.");
  // Test keys return action "" — only enforce the action when Cloudflare reports one.
  if (opts.expectedAction && result.action && result.action !== opts.expectedAction) {
    fail("CAPTCHA_FAILED", "The security check didn't match this form. Please try again.");
  }
}
