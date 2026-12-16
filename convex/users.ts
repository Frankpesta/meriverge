import { getAuthSessionId, getAuthUserId } from "@convex-dev/auth/server";
import { v } from "convex/values";
import { query } from "./_generated/server";
import { getSessionFlags } from "./lib/auth";
import { vKycStatus, vRole, vUserStatus } from "./lib/validators";

const vMe = v.object({
  id: v.id("users"),
  email: v.string(),
  firstName: v.string(),
  lastName: v.string(),
  country: v.optional(v.string()),
  phone: v.optional(v.string()),
  role: vRole,
  status: vUserStatus,
  kycStatus: vKycStatus,
  publicRef: v.string(),
  referralCode: v.string(),
  emailVerified: v.boolean(),
  twoFactorEnabled: v.boolean(),
  /** True when this session has passed the 2FA challenge (or 2FA is off). */
  twoFactorSatisfied: v.boolean(),
  /** Set when "keep me signed in" was off (D10); the session is deleted at this time. Informational. */
  sessionExpiresAt: v.optional(v.number()),
  sessionStarted: v.boolean(),
  suspendedReason: v.optional(v.string()),
});

/**
 * The signed-in viewer's own safe profile, or null when signed out. Used by proxy.ts and the layout gates
 * (lib/gate.ts), so it must not throw for half-signed-in states (unverified, 2FA pending, suspended).
 * Returns only the caller's own non-sensitive fields — no secrets, no storage ids.
 */
// eslint-disable-next-line @convex-dev/require-access-control -- identity-scoped: returns only the caller's own row
export const me = query({
  args: {},
  returns: v.union(v.null(), vMe),
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) return null;
    const sessionId = await getAuthSessionId(ctx);
    if (sessionId === null || (await ctx.db.get("authSessions", sessionId)) === null) return null;
    const user = await ctx.db.get("users", userId);
    if (user === null) return null;
    const flags = await getSessionFlags(ctx);
    const twoFactorEnabled = user.twoFactorEnabled === true;
    return {
      id: user._id,
      email: user.email ?? "",
      firstName: user.firstName ?? "",
      lastName: user.lastName ?? "",
      country: user.country,
      phone: user.phone,
      role: user.role ?? "user",
      status: user.status ?? "active",
      kycStatus: user.kycStatus ?? "not_submitted",
      publicRef: user.publicRef ?? "",
      referralCode: user.referralCode ?? "",
      emailVerified: user.emailVerificationTime !== undefined,
      twoFactorEnabled,
      twoFactorSatisfied: !twoFactorEnabled || flags?.twoFactorVerifiedAt !== undefined,
      sessionExpiresAt: flags?.expiresAt,
      sessionStarted: flags !== null,
      suspendedReason: user.status === "suspended" && user.suspendedReasonVisible ? user.suspendedReason : undefined,
    };
  },
});
