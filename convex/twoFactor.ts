import { getAuthSessionId } from "@convex-dev/auth/server";
import { v } from "convex/values";
import type { Id } from "./_generated/dataModel";
import { internalMutation, internalQuery, query, type MutationCtx } from "./_generated/server";
import { writeAudit } from "./lib/audit";
import { requireUser } from "./lib/auth";
import { fail } from "./lib/errors";
import { notify } from "./lib/notify";
import { enforceLimit } from "./lib/rateLimit";

// Storage side of TOTP 2FA. The cryptography runs in twoFactorNode.ts ("use node") which calls these
// internal functions; auth identity propagates from the action, and every function re-runs the guard.

/** Caller's 2FA status for settings pages. Never returns secrets. */
export const status = query({
  args: {},
  returns: v.object({ enabled: v.boolean(), recoveryCodesRemaining: v.number(), setupPending: v.boolean() }),
  handler: async (ctx) => {
    const user = await requireUser(ctx, { allowSuspended: true });
    return {
      enabled: user.twoFactorEnabled === true,
      recoveryCodesRemaining: user.twoFactorRecoveryHashes?.length ?? 0,
      setupPending: user.twoFactorPendingSecretEnc !== undefined,
    };
  },
});

/** Identity + encrypted material for the calling user (internal: only node actions read secrets). */
export const actorSecrets = internalQuery({
  args: { purpose: v.union(v.literal("setup"), v.literal("challenge"), v.literal("manage")) },
  returns: v.object({
    userId: v.id("users"),
    email: v.string(),
    enabled: v.boolean(),
    secretEnc: v.optional(v.string()),
    pendingEnc: v.optional(v.string()),
    recoveryHashes: v.array(v.string()),
    lastTimeStep: v.optional(v.number()),
  }),
  handler: async (ctx, args) => {
    const user = await requireUser(ctx, {
      allowPendingTwoFactor: args.purpose === "challenge",
      allowSuspended: true,
    });
    return {
      userId: user._id,
      email: user.email ?? "",
      enabled: user.twoFactorEnabled === true,
      secretEnc: user.twoFactorSecretEnc,
      pendingEnc: user.twoFactorPendingSecretEnc,
      recoveryHashes: user.twoFactorRecoveryHashes ?? [],
      lastTimeStep: user.twoFactorLastTimeStep,
    };
  },
});

/** 5 attempts / 15 min per user (docs/10 §5). Called before every code check. */
export const consumeAttempt = internalMutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    const user = await requireUser(ctx, { allowPendingTwoFactor: true, allowSuspended: true });
    await enforceLimit(ctx, "twoFactorVerify", user._id);
    return null;
  },
});

export const storePending = internalMutation({
  args: { pendingEnc: v.string() },
  returns: v.null(),
  handler: async (ctx, args) => {
    const user = await requireUser(ctx, { allowSuspended: true });
    if (user.twoFactorEnabled) fail("INVALID_STATE", "Two-factor authentication is already on.");
    await ctx.db.patch("users", user._id, { twoFactorPendingSecretEnc: args.pendingEnc });
    return null;
  },
});

export const enable = internalMutation({
  args: { recoveryHashes: v.array(v.string()), timeStep: v.number() },
  returns: v.null(),
  handler: async (ctx, args) => {
    const user = await requireUser(ctx, { allowSuspended: true });
    if (user.twoFactorEnabled) fail("INVALID_STATE", "Two-factor authentication is already on.");
    if (!user.twoFactorPendingSecretEnc) fail("INVALID_STATE", "Start two-factor setup again.");
    await ctx.db.patch("users", user._id, {
      twoFactorEnabled: true,
      twoFactorSecretEnc: user.twoFactorPendingSecretEnc,
      twoFactorPendingSecretEnc: undefined,
      twoFactorRecoveryHashes: args.recoveryHashes,
      twoFactorLastTimeStep: args.timeStep,
    });
    // The session that just proved possession counts as 2FA-verified.
    await markCurrentSessionVerified(ctx, user._id);
    await writeAudit(ctx, {
      actorId: user._id,
      actorRole: user.role === "admin" ? "admin" : "user",
      action: "user.2fa_enable",
      targetTable: "users",
      targetId: user._id,
      subjectUserId: user._id,
    });
    await notify(ctx, user._id, {
      kind: "security.2fa_enabled",
      title: "Two-factor authentication is on",
      body: "Your account now asks for a code from your authenticator app when you sign in.",
      href: "/dashboard/settings/security",
      inApp: user.role !== "admin",
      email: { template: "security.2fa_enabled", props: {}, category: "critical" },
    });
    return null;
  },
});

export const disable = internalMutation({
  args: { timeStep: v.optional(v.number()) },
  returns: v.null(),
  handler: async (ctx) => {
    const user = await requireUser(ctx, { allowSuspended: true });
    if (!user.twoFactorEnabled) fail("INVALID_STATE", "Two-factor authentication is already off.");
    if (user.role === "admin") fail("FORBIDDEN", "Admins must keep two-factor authentication on.");
    await ctx.db.patch("users", user._id, {
      twoFactorEnabled: false,
      twoFactorSecretEnc: undefined,
      twoFactorPendingSecretEnc: undefined,
      twoFactorRecoveryHashes: undefined,
      twoFactorLastTimeStep: undefined,
    });
    await writeAudit(ctx, {
      actorId: user._id,
      actorRole: "user",
      action: "user.2fa_disable",
      targetTable: "users",
      targetId: user._id,
      subjectUserId: user._id,
    });
    await notify(ctx, user._id, {
      kind: "security.2fa_disabled",
      title: "Two-factor authentication is off",
      body: "Your account no longer asks for an authenticator code. Turn it back on in Security settings.",
      href: "/dashboard/settings/security",
      email: { template: "security.2fa_disabled", props: {}, category: "critical" },
    });
    return null;
  },
});

/** After a valid TOTP or recovery code during sign-in. */
export const completeChallenge = internalMutation({
  args: { timeStep: v.optional(v.number()), usedRecoveryHash: v.optional(v.string()) },
  returns: v.object({ recoveryCodesRemaining: v.number() }),
  handler: async (ctx, args) => {
    const user = await requireUser(ctx, { allowPendingTwoFactor: true, allowSuspended: true });
    if (!user.twoFactorEnabled) fail("INVALID_STATE", "Two-factor authentication isn't on for this account.");
    const patch: { twoFactorLastTimeStep?: number; twoFactorRecoveryHashes?: string[] } = {};
    if (args.timeStep !== undefined) patch.twoFactorLastTimeStep = args.timeStep;
    let remaining = user.twoFactorRecoveryHashes?.length ?? 0;
    if (args.usedRecoveryHash !== undefined) {
      const hashes = (user.twoFactorRecoveryHashes ?? []).filter((h) => h !== args.usedRecoveryHash);
      if (hashes.length === remaining) fail("TWO_FACTOR_INVALID", "That recovery code has already been used.");
      patch.twoFactorRecoveryHashes = hashes;
      remaining = hashes.length;
    }
    await ctx.db.patch("users", user._id, patch);
    await markCurrentSessionVerified(ctx, user._id);
    if (args.usedRecoveryHash !== undefined) {
      await writeAudit(ctx, {
        actorId: user._id,
        actorRole: user.role === "admin" ? "admin" : "user",
        action: "user.2fa_recovery_used",
        targetTable: "users",
        targetId: user._id,
        subjectUserId: user._id,
        meta: { remaining },
      });
    }
    return { recoveryCodesRemaining: remaining };
  },
});

async function markCurrentSessionVerified(ctx: MutationCtx, userId: Id<"users">): Promise<void> {
  const sessionId = await getAuthSessionId(ctx);
  if (sessionId === null) fail("UNAUTHENTICATED", "Please sign in again.");
  const flags = await ctx.db
    .query("sessionFlags")
    .withIndex("by_session", (q) => q.eq("sessionId", sessionId))
    .unique();
  const now = Date.now();
  if (flags === null) {
    await ctx.db.insert("sessionFlags", {
      sessionId,
      userId,
      keepSignedIn: false,
      expiresAt: now + 24 * 60 * 60 * 1000,
      twoFactorVerifiedAt: now,
      createdAt: now,
    });
  } else {
    await ctx.db.patch("sessionFlags", flags._id, { twoFactorVerifiedAt: now });
  }
}
