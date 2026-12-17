import { getAuthSessionId, getAuthUserId } from "@convex-dev/auth/server";
import type { Doc } from "../_generated/dataModel";
import type { QueryCtx } from "../_generated/server";
import { fail } from "./errors";
import { getSettings } from "./settings";

// Rule 4: every public query/mutation starts with one of these guards. UI gating is convenience only.
// docs/04-business-logic.md §1, docs/02-architecture.md §3.

export type GuardOptions = {
  /** Suspended page + support: let suspended users through. */
  allowSuspended?: boolean;
  /** The 2FA challenge itself: signed in with password but 2FA not yet verified for this session. */
  allowPendingTwoFactor?: boolean;
};

export async function getSessionFlags(ctx: QueryCtx): Promise<Doc<"sessionFlags"> | null> {
  const sessionId = await getAuthSessionId(ctx);
  if (sessionId === null) return null;
  return await ctx.db
    .query("sessionFlags")
    .withIndex("by_session", (q) => q.eq("sessionId", sessionId))
    .unique();
}

/** Signed in, email verified, session not expired, 2FA satisfied, not suspended (unless allowed). */
export async function requireUser(ctx: QueryCtx, opts: GuardOptions = {}): Promise<Doc<"users">> {
  const userId = await getAuthUserId(ctx);
  if (userId === null) fail("UNAUTHENTICATED", "Please sign in to continue.");
  const user = await ctx.db.get("users", userId);
  if (user === null) fail("UNAUTHENTICATED", "Please sign in to continue.");
  if (user.emailVerificationTime === undefined) {
    fail("EMAIL_NOT_VERIFIED", "Please verify your email address first.");
  }

  // The Convex Auth session must still exist: signed-out, revoked and expired sessions (D10: deleted at
  // 24 h when "keep me signed in" is off) are rejected even while their access token is still valid.
  const sessionId = await getAuthSessionId(ctx);
  if (sessionId === null || (await ctx.db.get("authSessions", sessionId)) === null) {
    fail("SESSION_EXPIRED", "Your session has ended. Please sign in again.");
  }
  const flags = await getSessionFlags(ctx);
  if (user.twoFactorEnabled === true && flags?.twoFactorVerifiedAt === undefined && !opts.allowPendingTwoFactor) {
    fail("TWO_FACTOR_REQUIRED", "Enter your two-factor code to continue.");
  }
  if (user.status === "suspended" && !opts.allowSuspended) {
    fail("SUSPENDED", "Your account is suspended. Please contact support.");
  }
  return user;
}

/** requireUser + KYC approved (rule 5). Admins don't hold balances, so they're rejected here too. */
export async function requireApprovedUser(ctx: QueryCtx): Promise<Doc<"users">> {
  const user = await requireUser(ctx);
  if (user.role === "admin") fail("FORBIDDEN", "Admin accounts don't have a user dashboard.");
  if (user.kycStatus !== "approved") {
    fail("KYC_REQUIRED", "Please complete identity verification to use this feature.");
  }
  return user;
}

/**
 * Signed in, role admin, 2FA satisfied. D9: `allowTwoFactorSetup` lets an admin without 2FA reach
 * /admin/account to enable it — use it ONLY in the admin-account functions.
 */
export async function requireAdmin(
  ctx: QueryCtx,
  opts: { allowTwoFactorSetup?: boolean } = {},
): Promise<Doc<"users">> {
  const user = await requireUser(ctx);
  if (user.role !== "admin") fail("FORBIDDEN", "You don't have access to this area.");
  if (user.twoFactorEnabled !== true && !opts.allowTwoFactorSetup) {
    fail("TWO_FACTOR_SETUP_REQUIRED", "Turn on two-factor authentication to use the admin area.");
  }
  return user;
}

/** Blocks user money mutations while maintenance mode is on. */
export async function assertNotMaintenance(ctx: QueryCtx): Promise<void> {
  const settings = await getSettings(ctx);
  if (settings.maintenanceMode) {
    fail("MAINTENANCE", settings.maintenanceMessage || "Meriverge is under maintenance. Please try again shortly.");
  }
}

/**
 * Marks a function as intentionally public (marketing site: settings, activity feed, contact, newsletter).
 * Rule 4 still holds: every public function starts with a guard — this one documents that no sign-in is
 * required and that the handler only returns/accepts data that is safe for anonymous visitors.
 */
export function requirePublic(): void {}
