import { paginationOptsValidator } from "convex/server";
import { v } from "convex/values";
import type { Doc, Id } from "../_generated/dataModel";
import { mutation, query, type QueryCtx } from "../_generated/server";
import { writeAudit } from "../lib/audit";
import { requireAdmin } from "../lib/auth";
import { fail } from "../lib/errors";
import { displayName, initials } from "../lib/labels";
import { notify } from "../lib/notify";
import { vAddressDocType, vIdDocType, vKycStatus } from "../lib/validators";

// docs/04 §4, docs/06 §4–5. All functions: requireAdmin; every write audited.

const vStatus = v.union(v.literal("pending"), v.literal("approved"), v.literal("rejected"));

const vUserCard = v.object({
  id: v.id("users"),
  name: v.string(),
  initials: v.string(),
  email: v.string(),
  country: v.optional(v.string()),
  phone: v.optional(v.string()),
  publicRef: v.string(),
  kycStatus: vKycStatus,
  status: v.union(v.literal("active"), v.literal("suspended")),
  joinedAt: v.number(),
});

function userCard(u: Doc<"users">) {
  return {
    id: u._id,
    name: displayName(u),
    initials: initials(u),
    email: u.email ?? "",
    country: u.country,
    phone: u.phone,
    publicRef: u.publicRef ?? "",
    kycStatus: u.kycStatus ?? "not_submitted",
    status: u.status ?? "active",
    joinedAt: u._creationTime,
  };
}

const vSubmissionRow = v.object({
  id: v.id("kycSubmissions"),
  status: vStatus,
  idDocType: vIdDocType,
  addressDocType: vAddressDocType,
  submittedAt: v.number(),
  reviewedAt: v.optional(v.number()),
  user: vUserCard,
});

async function row(ctx: QueryCtx, s: Doc<"kycSubmissions">) {
  const user = await ctx.db.get("users", s.userId);
  if (user === null) throw new Error("submission without user");
  return {
    id: s._id,
    status: s.status,
    idDocType: s.idDocType,
    addressDocType: s.addressDocType,
    submittedAt: s.submittedAt,
    reviewedAt: s.reviewedAt,
    user: userCard(user),
  };
}

/** Tab counts. Bounded reads: the UI shows "999+" beyond the cap. */
export const counts = query({
  args: {},
  returns: v.object({ pending: v.number(), approved: v.number(), rejected: v.number() }),
  handler: async (ctx) => {
    await requireAdmin(ctx);
    const count = async (status: "pending" | "approved" | "rejected") =>
      (await ctx.db.query("kycSubmissions").withIndex("by_status_time", (q) => q.eq("status", status)).take(1000)).length;
    return { pending: await count("pending"), approved: await count("approved"), rejected: await count("rejected") };
  },
});

/** Queue: pending oldest first; approved/rejected newest first. */
export const list = query({
  args: { status: vStatus, paginationOpts: paginationOptsValidator },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    const result = await ctx.db
      .query("kycSubmissions")
      .withIndex("by_status_time", (q) => q.eq("status", args.status))
      .order(args.status === "pending" ? "asc" : "desc")
      .paginate(args.paginationOpts);
    return { ...result, page: await Promise.all(result.page.map((s) => row(ctx, s))) };
  },
});

export const get = query({
  args: { submissionId: v.id("kycSubmissions") },
  returns: v.union(
    v.null(),
    v.object({
      submission: v.object({
        id: v.id("kycSubmissions"),
        status: vStatus,
        idDocType: vIdDocType,
        idDocNumber: v.string(),
        addressDocType: vAddressDocType,
        submittedAt: v.number(),
        reviewedAt: v.optional(v.number()),
        reviewedBy: v.optional(v.string()),
        rejectionReason: v.optional(v.string()),
        files: v.array(v.object({ label: v.string(), storageId: v.id("_storage"), contentType: v.string() })),
      }),
      user: vUserCard,
      history: v.array(vSubmissionRow),
    }),
  ),
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    const s = await ctx.db.get("kycSubmissions", args.submissionId);
    if (s === null) return null;
    const user = await ctx.db.get("users", s.userId);
    if (user === null) return null;
    const reviewer = s.reviewedBy ? await ctx.db.get("users", s.reviewedBy) : null;
    const fileList: Array<[string, Id<"_storage"> | undefined]> = [
      ["ID — front", s.idFrontId],
      ["ID — back", s.idBackId],
      ["Proof of address", s.addressDocId],
    ];
    const files = [];
    for (const [label, storageId] of fileList) {
      if (!storageId) continue;
      const meta = await ctx.db.system.get("_storage", storageId);
      files.push({ label, storageId, contentType: meta?.contentType ?? "application/octet-stream" });
    }
    const others = await ctx.db
      .query("kycSubmissions")
      .withIndex("by_user", (q) => q.eq("userId", s.userId))
      .order("desc")
      .take(20);
    return {
      submission: {
        id: s._id,
        status: s.status,
        idDocType: s.idDocType,
        idDocNumber: s.idDocNumber,
        addressDocType: s.addressDocType,
        submittedAt: s.submittedAt,
        reviewedAt: s.reviewedAt,
        reviewedBy: reviewer ? displayName(reviewer) : undefined,
        rejectionReason: s.rejectionReason,
        files,
      },
      user: userCard(user),
      history: await Promise.all(others.filter((o) => o._id !== s._id).map((o) => row(ctx, o))),
    };
  },
});

async function nextPendingId(ctx: QueryCtx): Promise<Id<"kycSubmissions"> | null> {
  const next = await ctx.db
    .query("kycSubmissions")
    .withIndex("by_status_time", (q) => q.eq("status", "pending"))
    .order("asc")
    .first();
  return next?._id ?? null;
}

export const approve = mutation({
  args: { submissionId: v.id("kycSubmissions") },
  returns: v.object({ nextId: v.union(v.id("kycSubmissions"), v.null()) }),
  handler: async (ctx, args) => {
    const admin = await requireAdmin(ctx);
    const s = await ctx.db.get("kycSubmissions", args.submissionId);
    if (s === null) fail("NOT_FOUND", "Submission not found.");
    if (s.status !== "pending") fail("INVALID_STATE", `This submission was already ${s.status}.`);
    const user = await ctx.db.get("users", s.userId);
    if (user === null) fail("NOT_FOUND", "User not found.");
    const now = Date.now();
    await ctx.db.patch("kycSubmissions", s._id, { status: "approved", reviewedBy: admin._id, reviewedAt: now });
    await ctx.db.patch("users", user._id, { kycStatus: "approved", kycApprovedAt: now });
    await writeAudit(ctx, {
      actorId: admin._id,
      actorRole: "admin",
      action: "kyc.approve",
      targetTable: "kycSubmissions",
      targetId: s._id,
      subjectUserId: user._id,
      before: { submission: "pending", kycStatus: user.kycStatus },
      after: { submission: "approved", kycStatus: "approved" },
    });
    await notify(ctx, user._id, {
      kind: "kyc.approved",
      title: "You're verified",
      body: "Your identity is verified and your dashboard is unlocked. Make your first deposit to start investing.",
      href: "/dashboard",
      email: { template: "kyc.approved", props: {}, category: "critical" },
    });
    return { nextId: await nextPendingId(ctx) };
  },
});

export const reject = mutation({
  args: { submissionId: v.id("kycSubmissions"), reason: v.string() },
  returns: v.object({ nextId: v.union(v.id("kycSubmissions"), v.null()) }),
  handler: async (ctx, args) => {
    const admin = await requireAdmin(ctx);
    const reason = args.reason.trim();
    if (reason.length < 10) fail("VALIDATION", "Give the user a reason of at least 10 characters.");
    if (reason.length > 1000) fail("VALIDATION", "Keep the reason under 1,000 characters.");
    const s = await ctx.db.get("kycSubmissions", args.submissionId);
    if (s === null) fail("NOT_FOUND", "Submission not found.");
    if (s.status !== "pending") fail("INVALID_STATE", `This submission was already ${s.status}.`);
    const user = await ctx.db.get("users", s.userId);
    if (user === null) fail("NOT_FOUND", "User not found.");
    const now = Date.now();
    await ctx.db.patch("kycSubmissions", s._id, {
      status: "rejected",
      rejectionReason: reason,
      reviewedBy: admin._id,
      reviewedAt: now,
    });
    await ctx.db.patch("users", user._id, { kycStatus: "rejected" });
    await writeAudit(ctx, {
      actorId: admin._id,
      actorRole: "admin",
      action: "kyc.reject",
      targetTable: "kycSubmissions",
      targetId: s._id,
      subjectUserId: user._id,
      reason,
      before: { submission: "pending", kycStatus: user.kycStatus },
      after: { submission: "rejected", kycStatus: "rejected" },
    });
    await notify(ctx, user._id, {
      kind: "kyc.rejected",
      title: "Please resubmit your documents",
      body: reason,
      href: "/dashboard/verification",
      email: { template: "kyc.rejected", props: { reason }, category: "critical" },
    });
    return { nextId: await nextPendingId(ctx) };
  },
});
