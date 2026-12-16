import { v } from "convex/values";
import { internalMutation, internalQuery, mutation } from "./_generated/server";
import { requireUser } from "./lib/auth";
import { fail } from "./lib/errors";
import { MAX_FILE_BYTES } from "./lib/files";

const vPurpose = v.union(v.literal("kyc"), v.literal("deposit"), v.literal("ticket"));

/** Upload URL for an authenticated user (docs/02 §4). Suspended users may still attach to support tickets. */
export const generateUploadUrl = mutation({
  args: { purpose: vPurpose },
  returns: v.string(),
  handler: async (ctx, args) => {
    const user = await requireUser(ctx, { allowSuspended: args.purpose === "ticket" });
    if (args.purpose === "kyc" && user.kycStatus === "approved") fail("INVALID_STATE", "You're already verified.");
    return await ctx.storage.generateUploadUrl();
  },
});

/** Called right after a successful upload: records the uploader so only they can attach the file. */
export const registerUpload = mutation({
  args: { storageId: v.id("_storage"), purpose: vPurpose },
  returns: v.null(),
  handler: async (ctx, args) => {
    const user = await requireUser(ctx, { allowSuspended: args.purpose === "ticket" });
    const existing = await ctx.db
      .query("uploads")
      .withIndex("by_storage", (q) => q.eq("storageId", args.storageId))
      .unique();
    if (existing !== null) {
      if (existing.ownerId !== user._id) fail("INVALID_FILE", "That file belongs to someone else.");
      return null;
    }
    const meta = await ctx.db.system.get("_storage", args.storageId);
    if (meta === null) fail("INVALID_FILE", "Upload not found. Please try again.");
    if (meta.size > MAX_FILE_BYTES) {
      await ctx.storage.delete(args.storageId);
      fail("INVALID_FILE", "Files must be 10 MB or smaller.");
    }
    await ctx.db.insert("uploads", { storageId: args.storageId, ownerId: user._id, purpose: args.purpose, createdAt: Date.now() });
    return null;
  },
});

/** User removed a file before submitting. Only unattached uploads they own. */
export const discardUpload = mutation({
  args: { storageId: v.id("_storage") },
  returns: v.null(),
  handler: async (ctx, args) => {
    const user = await requireUser(ctx, { allowSuspended: true });
    const upload = await ctx.db
      .query("uploads")
      .withIndex("by_storage", (q) => q.eq("storageId", args.storageId))
      .unique();
    if (upload === null || upload.ownerId !== user._id || upload.attachedTo !== undefined) return null;
    await ctx.storage.delete(args.storageId);
    await ctx.db.delete("uploads", upload._id);
    return null;
  },
});

/** Daily cron: delete uploads never attached within 24 h (docs/10 §3). */
export const cleanupOrphans = internalMutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    const cutoff = Date.now() - 24 * 60 * 60 * 1000;
    const stale = await ctx.db
      .query("uploads")
      .withIndex("by_attached_created", (q) => q.eq("attachedTo", undefined).lt("createdAt", cutoff))
      .take(200);
    for (const u of stale) {
      if ((await ctx.db.system.get("_storage", u.storageId)) !== null) await ctx.storage.delete(u.storageId);
      await ctx.db.delete("uploads", u._id);
    }
    return null;
  },
});

/**
 * Who may read a stored file. Used by the authenticated HTTP file endpoint (http.ts): KYC files → admins only;
 * deposit screenshots and ticket attachments → the owner or an admin. Returns the content type, or null.
 */
export const authorizeRead = internalQuery({
  args: { storageId: v.id("_storage") },
  returns: v.union(v.null(), v.object({ contentType: v.string() })),
  handler: async (ctx, args) => {
    const viewer = await requireUser(ctx, { allowSuspended: true });
    const upload = await ctx.db
      .query("uploads")
      .withIndex("by_storage", (q) => q.eq("storageId", args.storageId))
      .unique();
    if (upload === null || upload.attachedTo === undefined) return null;
    const isAdmin = viewer.role === "admin" && viewer.twoFactorEnabled === true;
    const allowed = upload.purpose === "kyc" ? isAdmin : isAdmin || upload.ownerId === viewer._id;
    if (!allowed) return null;
    const meta = await ctx.db.system.get("_storage", args.storageId);
    return meta ? { contentType: meta.contentType ?? "application/octet-stream" } : null;
  },
});
