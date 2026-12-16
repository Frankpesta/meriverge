import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { writeAudit } from "./lib/audit";
import { requireUser } from "./lib/auth";
import { fail } from "./lib/errors";
import { claimUpload } from "./lib/files";
import { notify, notifyAdmins } from "./lib/notify";
import { ADDRESS_DOC_LABEL, ID_DOC_LABEL, displayName } from "./lib/labels";
import { vAddressDocType, vIdDocType, vKycStatus } from "./lib/validators";

// docs/04-business-logic.md §4. Users see their own submission summary only — never storage ids.

export const mine = query({
  args: {},
  returns: v.object({
    kycStatus: vKycStatus,
    latest: v.union(
      v.null(),
      v.object({
        status: v.union(v.literal("pending"), v.literal("approved"), v.literal("rejected")),
        idDocType: vIdDocType,
        idDocNumber: v.string(),
        addressDocType: vAddressDocType,
        hasIdBack: v.boolean(),
        submittedAt: v.number(),
        reviewedAt: v.optional(v.number()),
        rejectionReason: v.optional(v.string()),
      }),
    ),
  }),
  handler: async (ctx) => {
    const user = await requireUser(ctx);
    const latest = await ctx.db
      .query("kycSubmissions")
      .withIndex("by_user", (q) => q.eq("userId", user._id))
      .order("desc")
      .first();
    return {
      kycStatus: user.kycStatus ?? "not_submitted",
      latest: latest && {
        status: latest.status,
        idDocType: latest.idDocType,
        idDocNumber: latest.idDocNumber,
        addressDocType: latest.addressDocType,
        hasIdBack: latest.idBackId !== undefined,
        submittedAt: latest.submittedAt,
        reviewedAt: latest.reviewedAt,
        rejectionReason: latest.rejectionReason,
      },
    };
  },
});

export const submit = mutation({
  args: {
    idDocType: vIdDocType,
    idDocNumber: v.string(),
    idFrontId: v.id("_storage"),
    idBackId: v.optional(v.id("_storage")),
    addressDocType: vAddressDocType,
    addressDocId: v.id("_storage"),
    confirmed: v.boolean(),
  },
  returns: v.id("kycSubmissions"),
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    if (user.role === "admin") fail("FORBIDDEN", "Admin accounts don't need identity verification.");
    if (user.kycStatus === "approved") fail("INVALID_STATE", "You're already verified.");
    if (user.kycStatus === "pending") fail("INVALID_STATE", "Your documents are already under review.");
    if (!args.confirmed) fail("VALIDATION", "Please confirm these documents are genuine and belong to you.");

    const idDocNumber = args.idDocNumber.trim().toUpperCase();
    if (!/^[A-Z0-9][A-Z0-9 -]{3,29}$/.test(idDocNumber)) fail("VALIDATION", "Enter your document number as shown on the ID.");
    if (args.idDocType !== "passport" && args.idBackId === undefined) {
      fail("VALIDATION", "Please upload the back of your ID.");
    }
    const ids = [args.idFrontId, args.idBackId, args.addressDocId].filter(Boolean);
    if (new Set(ids).size !== ids.length) fail("INVALID_FILE", "Each document must be a different file.");

    const now = Date.now();
    const submissionId = await ctx.db.insert("kycSubmissions", {
      userId: user._id,
      idDocType: args.idDocType,
      idDocNumber,
      idFrontId: args.idFrontId,
      idBackId: args.idBackId,
      addressDocType: args.addressDocType,
      addressDocId: args.addressDocId,
      status: "pending",
      submittedAt: now,
    });
    const target = `kycSubmissions:${submissionId}`;
    await claimUpload(ctx, { storageId: args.idFrontId, ownerId: user._id, purpose: "kyc", target, label: "Front of ID" });
    if (args.idBackId) {
      await claimUpload(ctx, { storageId: args.idBackId, ownerId: user._id, purpose: "kyc", target, label: "Back of ID" });
    }
    await claimUpload(ctx, { storageId: args.addressDocId, ownerId: user._id, purpose: "kyc", target, label: "Proof of address" });

    await ctx.db.patch("users", user._id, { kycStatus: "pending" });
    await writeAudit(ctx, {
      actorId: user._id,
      actorRole: "user",
      action: "kyc.submit",
      targetTable: "kycSubmissions",
      targetId: submissionId,
      subjectUserId: user._id,
      before: { kycStatus: user.kycStatus ?? "not_submitted" },
      after: { kycStatus: "pending" },
    });
    await notify(ctx, user._id, {
      kind: "kyc.received",
      title: "Documents received",
      body: "We're reviewing your identity documents and will let you know as soon as we're done.",
      href: "/dashboard/verification",
      email: { template: "kyc.received", props: {}, category: "critical" },
    });
    await notifyAdmins(ctx, "admin.kyc_new", {
      title: "New KYC submission",
      intro: "A new identity submission is waiting for review.",
      rows: [
        ["User", `${displayName(user)} · ${user.publicRef ?? ""}`],
        ["Documents", `${ID_DOC_LABEL[args.idDocType]} · ${ADDRESS_DOC_LABEL[args.addressDocType]}`],
      ],
      path: `/admin/kyc/${submissionId}`,
      cta: "Review submission",
    });
    return submissionId;
  },
});
