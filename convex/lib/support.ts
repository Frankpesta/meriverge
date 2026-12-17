import { v } from "convex/values";
import type { Doc, Id } from "../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../_generated/server";
import { fail } from "./errors";
import { claimUpload } from "./files";

// docs/04 §12 shared helpers for user + admin support.
export const MAX_ATTACHMENTS = 3;
export const MAX_BODY = 5000;

export const vMessage = v.object({
  id: v.id("ticketMessages"),
  authorRole: v.union(v.literal("user"), v.literal("admin")),
  authorName: v.string(),
  body: v.string(),
  attachments: v.array(v.object({ storageId: v.id("_storage"), contentType: v.string(), size: v.number() })),
  createdAt: v.number(),
});

export function cleanBody(body: string): string {
  const b = body.trim();
  if (b.length < 1) fail("VALIDATION", "Write a message first.");
  if (b.length > MAX_BODY) fail("VALIDATION", `Keep messages under ${MAX_BODY.toLocaleString("en-US")} characters.`);
  return b;
}

/** Validates and claims up to 3 uploads for this ticket. */
export async function claimAttachments(ctx: MutationCtx, ownerId: Id<"users">, ticketId: Id<"tickets">, ids: Id<"_storage">[]) {
  if (ids.length > MAX_ATTACHMENTS) fail("VALIDATION", `Attach up to ${MAX_ATTACHMENTS} files per message.`);
  if (new Set(ids).size !== ids.length) fail("VALIDATION", "The same file is attached twice.");
  for (const [i, storageId] of ids.entries()) {
    await claimUpload(ctx, { storageId, ownerId, purpose: "ticket", target: `tickets:${ticketId}`, label: `Attachment ${i + 1}` });
  }
}

export async function loadMessages(ctx: QueryCtx, ticket: Doc<"tickets">, viewerRole: "user" | "admin") {
  const rows = await ctx.db.query("ticketMessages").withIndex("by_ticket", (q) => q.eq("ticketId", ticket._id)).take(500);
  const names = new Map<string, string>();
  const out = [];
  for (const m of rows) {
    let authorName: string;
    if (m.authorRole === "admin") {
      // Users see "Meriverge support"; admins see which colleague replied.
      if (viewerRole === "user") authorName = "Meriverge support";
      else {
        if (!names.has(m.authorId)) {
          const a = await ctx.db.get("users", m.authorId);
          names.set(m.authorId, a ? `${a.firstName ?? ""} ${a.lastName ?? ""}`.trim() || "Admin" : "Admin");
        }
        authorName = names.get(m.authorId)!;
      }
    } else authorName = viewerRole === "user" ? "You" : "Customer";
    const attachments = [];
    for (const storageId of m.attachmentIds) {
      const meta = await ctx.db.system.get("_storage", storageId);
      if (meta) attachments.push({ storageId, contentType: meta.contentType ?? "application/octet-stream", size: meta.size });
    }
    out.push({ id: m._id, authorRole: m.authorRole, authorName, body: m.body, attachments, createdAt: m.createdAt });
  }
  return out;
}

export const vTicketRow = {
  id: v.id("tickets"),
  number: v.number(),
  subject: v.string(),
  category: v.string(),
  status: v.union(v.literal("open"), v.literal("answered"), v.literal("closed")),
  priority: v.union(v.literal("low"), v.literal("normal"), v.literal("high")),
  relatedRef: v.optional(v.string()),
  lastMessageAt: v.number(),
  createdAt: v.number(),
};

export const ticketRow = (t: Doc<"tickets">) => ({
  id: t._id,
  number: t.number,
  subject: t.subject,
  category: t.category,
  status: t.status,
  priority: t.priority,
  relatedRef: t.relatedRef,
  lastMessageAt: t.lastMessageAt,
  createdAt: t.createdAt,
});
