import type { Id } from "../_generated/dataModel";
import type { MutationCtx } from "../_generated/server";
import { fail } from "./errors";

// docs/10-security.md §3: allow-listed types, ≤ 10 MB, uploaded by this user, not attached elsewhere.
export const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp", "application/pdf"] as const;
export const MAX_FILE_BYTES = 10 * 1024 * 1024;

export type UploadPurpose = "kyc" | "deposit" | "ticket";

/** Validates a freshly uploaded file and marks it attached to `target`. Throws INVALID_FILE otherwise. */
export async function claimUpload(
  ctx: MutationCtx,
  args: { storageId: Id<"_storage">; ownerId: Id<"users">; purpose: UploadPurpose; target: string; label: string },
): Promise<void> {
  const upload = await ctx.db
    .query("uploads")
    .withIndex("by_storage", (q) => q.eq("storageId", args.storageId))
    .unique();
  if (upload === null || upload.ownerId !== args.ownerId || upload.purpose !== args.purpose) {
    fail("INVALID_FILE", `${args.label}: please upload the file again.`);
  }
  if (upload.attachedTo !== undefined) fail("INVALID_FILE", `${args.label} is already attached elsewhere.`);
  const meta = await ctx.db.system.get("_storage", args.storageId);
  if (meta === null) fail("INVALID_FILE", `${args.label}: the upload is missing. Please upload it again.`);
  if (!ALLOWED_TYPES.includes((meta.contentType ?? "") as (typeof ALLOWED_TYPES)[number])) {
    fail("INVALID_FILE", `${args.label} must be a JPG, PNG, WEBP or PDF.`);
  }
  if (meta.size > MAX_FILE_BYTES) fail("INVALID_FILE", `${args.label} must be 10 MB or smaller.`);
  await ctx.db.patch("uploads", upload._id, { attachedTo: args.target });
}
