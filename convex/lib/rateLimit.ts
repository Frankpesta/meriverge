import { HOUR, MINUTE, RateLimiter } from "@convex-dev/rate-limiter";
import { components } from "../_generated/api";
import type { MutationCtx } from "../_generated/server";
import { fail } from "./errors";

// docs/10-security.md §5. Sign-in attempt throttling is also enforced by Convex Auth itself.
const LIMITS = {
  signIn: { kind: "fixed window", rate: 10, period: 15 * MINUTE },
  otpSend: { kind: "fixed window", rate: 5, period: HOUR },
  twoFactorVerify: { kind: "fixed window", rate: 5, period: 15 * MINUTE },
  depositCreate: { kind: "fixed window", rate: 10, period: HOUR },
  withdrawalRequest: { kind: "fixed window", rate: 5, period: HOUR },
  ticketCreate: { kind: "fixed window", rate: 10, period: 24 * HOUR },
  contactForm: { kind: "fixed window", rate: 5, period: HOUR },
  newsletter: { kind: "fixed window", rate: 5, period: HOUR },
  // D58: Convex never sees the visitor's IP, so public forms are limited per email and site-wide.
  contactGlobal: { kind: "fixed window", rate: 60, period: HOUR },
  newsletterGlobal: { kind: "fixed window", rate: 120, period: HOUR },
} as const;

export const rateLimiter = new RateLimiter(components.rateLimiter, LIMITS);

export type LimitName = keyof typeof LIMITS;

/** Consume one token or throw RATE_LIMITED with a friendly retry hint. */
export async function enforceLimit(ctx: MutationCtx, name: LimitName, key: string): Promise<void> {
  const { ok, retryAfter } = await rateLimiter.limit(ctx, name, { key });
  if (!ok) {
    const minutes = Math.max(1, Math.ceil((retryAfter ?? 60_000) / 60_000));
    fail("RATE_LIMITED", `Too many attempts. Please try again in ${minutes} minute${minutes === 1 ? "" : "s"}.`);
  }
}
