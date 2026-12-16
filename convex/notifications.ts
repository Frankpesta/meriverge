import { paginationOptsValidator } from "convex/server";
import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { requireUser } from "./lib/auth";
import { fail } from "./lib/errors";

// docs/04 §13, docs/05 §17. Allowed before KYC approval and while suspended (account communication).
const guard = { allowSuspended: true } as const;

const vNotification = v.object({
  _id: v.id("notifications"),
  _creationTime: v.number(),
  userId: v.id("users"),
  kind: v.string(),
  title: v.string(),
  body: v.string(),
  href: v.optional(v.string()),
  readAt: v.optional(v.number()),
  createdAt: v.number(),
});

export const list = query({
  args: { paginationOpts: paginationOptsValidator, unreadOnly: v.optional(v.boolean()) },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx, guard);
    if (args.unreadOnly) {
      return await ctx.db
        .query("notifications")
        .withIndex("by_user_unread", (q) => q.eq("userId", user._id).eq("readAt", undefined))
        .order("desc")
        .paginate(args.paginationOpts);
    }
    return await ctx.db
      .query("notifications")
      .withIndex("by_user_time", (q) => q.eq("userId", user._id))
      .order("desc")
      .paginate(args.paginationOpts);
  },
});

/** Bell popover: latest 8 + unread count (capped at 99 for the badge). */
export const bell = query({
  args: {},
  returns: v.object({ latest: v.array(vNotification), unread: v.number() }),
  handler: async (ctx) => {
    const user = await requireUser(ctx, guard);
    const latest = await ctx.db
      .query("notifications")
      .withIndex("by_user_time", (q) => q.eq("userId", user._id))
      .order("desc")
      .take(8);
    const unread = (
      await ctx.db
        .query("notifications")
        .withIndex("by_user_unread", (q) => q.eq("userId", user._id).eq("readAt", undefined))
        .take(100)
    ).length;
    return { latest, unread };
  },
});

export const markRead = mutation({
  args: { id: v.id("notifications") },
  returns: v.null(),
  handler: async (ctx, args) => {
    const user = await requireUser(ctx, guard);
    const n = await ctx.db.get("notifications", args.id);
    if (n === null || n.userId !== user._id) fail("NOT_FOUND", "Notification not found.");
    if (n.readAt === undefined) await ctx.db.patch("notifications", n._id, { readAt: Date.now() });
    return null;
  },
});

export const markAllRead = mutation({
  args: {},
  returns: v.object({ updated: v.number(), more: v.boolean() }),
  handler: async (ctx) => {
    const user = await requireUser(ctx, guard);
    const batch = await ctx.db
      .query("notifications")
      .withIndex("by_user_unread", (q) => q.eq("userId", user._id).eq("readAt", undefined))
      .take(500);
    const now = Date.now();
    for (const n of batch) await ctx.db.patch("notifications", n._id, { readAt: now });
    return { updated: batch.length, more: batch.length === 500 };
  },
});
