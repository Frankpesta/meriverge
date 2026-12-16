import { getAuthSessionId } from "@convex-dev/auth/server";
import { v } from "convex/values";
import { internal } from "./_generated/api";
import { internalMutation, mutation } from "./_generated/server";
import { requireUser } from "./lib/auth";
import { fail } from "./lib/errors";

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Called by the client right after a successful sign-in / verification. Records "keep me signed in"
 * (D10: 24 h sessions otherwise) and the device. Idempotent per session; never clears 2FA state.
 */
export const start = mutation({
  args: { keepSignedIn: v.boolean(), userAgent: v.optional(v.string()) },
  returns: v.null(),
  handler: async (ctx, args) => {
    const user = await requireUser(ctx, { allowPendingTwoFactor: true, allowSuspended: true });
    const sessionId = await getAuthSessionId(ctx);
    if (sessionId === null) fail("UNAUTHENTICATED", "Please sign in again.");
    const existing = await ctx.db
      .query("sessionFlags")
      .withIndex("by_session", (q) => q.eq("sessionId", sessionId))
      .unique();
    const now = Date.now();
    const fields = {
      keepSignedIn: args.keepSignedIn,
      expiresAt: args.keepSignedIn ? undefined : now + DAY_MS,
      userAgent: args.userAgent?.slice(0, 300),
    };
    if (existing === null) {
      await ctx.db.insert("sessionFlags", { sessionId, userId: user._id, createdAt: now, ...fields });
    } else if (existing.userId === user._id) {
      await ctx.db.patch("sessionFlags", existing._id, fields);
    }
    if (!args.keepSignedIn) {
      // D10: end this session after 24 h — shorten the Convex Auth session and delete it on time.
      const session = await ctx.db.get("authSessions", sessionId);
      const expiresAt = now + DAY_MS;
      if (session !== null && session.expirationTime > expiresAt) {
        await ctx.db.patch("authSessions", sessionId, { expirationTime: expiresAt });
      }
      await ctx.scheduler.runAt(expiresAt, internal.sessions.expire, { sessionId });
    }
    await ctx.db.patch("users", user._id, { lastSeenAt: now });
    return null;
  },
});

/** Deletes a session, its refresh tokens and flags. Idempotent. Used for the 24 h expiry (D10). */
export const expire = internalMutation({
  args: { sessionId: v.id("authSessions") },
  returns: v.null(),
  handler: async (ctx, args) => {
    const flags = await ctx.db
      .query("sessionFlags")
      .withIndex("by_session", (q) => q.eq("sessionId", args.sessionId))
      .unique();
    // A later sessions.start with keepSignedIn=true cancels the expiry.
    if (flags?.keepSignedIn === true) return null;
    for await (const token of ctx.db
      .query("authRefreshTokens")
      .withIndex("sessionId", (q) => q.eq("sessionId", args.sessionId))) {
      await ctx.db.delete("authRefreshTokens", token._id);
    }
    if ((await ctx.db.get("authSessions", args.sessionId)) !== null) {
      await ctx.db.delete("authSessions", args.sessionId);
    }
    if (flags !== null) await ctx.db.delete("sessionFlags", flags._id);
    return null;
  },
});
