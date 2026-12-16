import { getAuthSessionId } from "@convex-dev/auth/server";
import { v } from "convex/values";
import { internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { internalMutation, mutation, query, type MutationCtx } from "./_generated/server";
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

/** Active sessions for settings → security (docs/05 §18). */
export const list = query({
  args: {},
  returns: v.array(
    v.object({
      id: v.id("authSessions"),
      current: v.boolean(),
      userAgent: v.optional(v.string()),
      startedAt: v.number(),
      keepSignedIn: v.boolean(),
    }),
  ),
  handler: async (ctx) => {
    const user = await requireUser(ctx, { allowSuspended: true });
    const currentId = await getAuthSessionId(ctx);
    const sessions = await ctx.db
      .query("authSessions")
      .withIndex("userId", (q) => q.eq("userId", user._id))
      .take(50);
    const out = [];
    for (const s of sessions) {
      const flags = await ctx.db
        .query("sessionFlags")
        .withIndex("by_session", (q) => q.eq("sessionId", s._id))
        .unique();
      out.push({
        id: s._id,
        current: s._id === currentId,
        userAgent: flags?.userAgent,
        startedAt: flags?.createdAt ?? s._creationTime,
        keepSignedIn: flags?.keepSignedIn ?? false,
      });
    }
    return out.sort((a, b) => Number(b.current) - Number(a.current) || b.startedAt - a.startedAt);
  },
});

async function deleteSession(ctx: MutationCtx, sessionId: Id<"authSessions">) {
  for await (const token of ctx.db.query("authRefreshTokens").withIndex("sessionId", (q) => q.eq("sessionId", sessionId))) {
    await ctx.db.delete("authRefreshTokens", token._id);
  }
  const flags = await ctx.db
    .query("sessionFlags")
    .withIndex("by_session", (q) => q.eq("sessionId", sessionId))
    .unique();
  if (flags !== null) await ctx.db.delete("sessionFlags", flags._id);
  if ((await ctx.db.get("authSessions", sessionId)) !== null) await ctx.db.delete("authSessions", sessionId);
}

export const revoke = mutation({
  args: { sessionId: v.id("authSessions") },
  returns: v.null(),
  handler: async (ctx, args) => {
    const user = await requireUser(ctx, { allowSuspended: true });
    const session = await ctx.db.get("authSessions", args.sessionId);
    if (session === null || session.userId !== user._id) fail("NOT_FOUND", "Session not found.");
    if (args.sessionId === (await getAuthSessionId(ctx))) fail("INVALID_STATE", "Use Sign out to end this session.");
    await deleteSession(ctx, args.sessionId);
    return null;
  },
});

export const revokeOthers = mutation({
  args: {},
  returns: v.object({ revoked: v.number() }),
  handler: async (ctx) => {
    const user = await requireUser(ctx, { allowSuspended: true });
    const currentId = await getAuthSessionId(ctx);
    const sessions = await ctx.db
      .query("authSessions")
      .withIndex("userId", (q) => q.eq("userId", user._id))
      .take(100);
    let revoked = 0;
    for (const s of sessions) {
      if (s._id === currentId) continue;
      await deleteSession(ctx, s._id);
      revoked++;
    }
    return { revoked };
  },
});
