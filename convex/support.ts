import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { writeAudit } from "./lib/audit";
import { requireUser } from "./lib/auth";
import { fail } from "./lib/errors";
import { displayName } from "./lib/labels";
import { notifyAdmins } from "./lib/notify";
import { enforceLimit } from "./lib/rateLimit";
import { getSettings } from "./lib/settings";
import { nextTicketNumber } from "./lib/refs";
import { claimAttachments, cleanBody, loadMessages, ticketRow, vMessage, vTicketRow } from "./lib/support";
import { vTicketCategory } from "./lib/validators";

// docs/04 §12 + docs/05 §14–16. Suspended users keep support (requireUser allowSuspended); no KYC gate (rule 5).

export const mine = query({
  args: {},
  returns: v.array(v.object({ ...vTicketRow, unread: v.boolean() })),
  handler: async (ctx) => {
    const user = await requireUser(ctx, { allowSuspended: true });
    const rows = await ctx.db.query("tickets").withIndex("by_user", (q) => q.eq("userId", user._id)).order("desc").take(200);
    return rows.map((t) => ({ ...ticketRow(t), unread: t.unreadForUser }));
  },
});

export const get = query({
  args: { ticketId: v.string() },
  returns: v.union(v.null(), v.object({ ticket: v.object(vTicketRow), messages: v.array(vMessage) })),
  handler: async (ctx, args) => {
    const user = await requireUser(ctx, { allowSuspended: true });
    const id = ctx.db.normalizeId("tickets", args.ticketId);
    const t = id ? await ctx.db.get("tickets", id) : null;
    if (t === null || t.userId !== user._id) return null;
    return { ticket: ticketRow(t), messages: await loadMessages(ctx, t, "user") };
  },
});

export const unreadCount = query({
  args: {},
  returns: v.number(),
  handler: async (ctx) => {
    const user = await requireUser(ctx, { allowSuspended: true });
    const rows = await ctx.db.query("tickets").withIndex("by_user", (q) => q.eq("userId", user._id)).take(200);
    return rows.filter((t) => t.unreadForUser).length;
  },
});

export const createTicket = mutation({
  args: {
    subject: v.string(),
    category: vTicketCategory,
    body: v.string(),
    relatedRef: v.optional(v.string()),
    attachmentIds: v.array(v.id("_storage")),
  },
  returns: v.object({ ticketId: v.id("tickets"), number: v.number() }),
  handler: async (ctx, args) => {
    const user = await requireUser(ctx, { allowSuspended: true });
    const subject = args.subject.trim();
    if (subject.length < 4 || subject.length > 120) fail("VALIDATION", "Subject must be 4–120 characters.");
    const body = cleanBody(args.body);
    const ref = args.relatedRef?.trim().toUpperCase() || undefined;
    if (ref && !/^[A-Z]{3}-\d{6,}$/.test(ref)) fail("VALIDATION", "Related reference looks wrong — e.g. DEP-000123.");
    await enforceLimit(ctx, "ticketCreate", user._id);

    const now = Date.now();
    const number = await nextTicketNumber(ctx);
    const ticketId = await ctx.db.insert("tickets", {
      userId: user._id,
      number,
      subject,
      category: args.category,
      status: "open",
      priority: "normal",
      relatedRef: ref,
      lastMessageAt: now,
      unreadForUser: false,
      unreadForAdmin: true,
      createdAt: now,
    });
    await claimAttachments(ctx, user._id, ticketId, args.attachmentIds);
    await ctx.db.insert("ticketMessages", { ticketId, authorId: user._id, authorRole: "user", body, attachmentIds: args.attachmentIds, createdAt: now });
    await writeAudit(ctx, { actorId: user._id, actorRole: "user", action: "ticket.create", targetTable: "tickets", targetId: ticketId, subjectUserId: user._id });
    await notifyAdmins(ctx, "admin.ticket_new", {
      title: `New ticket T-${number}`,
      intro: `${displayName(user)} opened a support ticket.`,
      rows: [
        ["Subject", subject],
        ["Category", args.category],
        ["Related", ref ?? "—"],
      ],
      path: `/admin/support/${ticketId}`,
      cta: "Open ticket",
    });
    return { ticketId, number };
  },
});

export const reply = mutation({
  args: { ticketId: v.id("tickets"), body: v.string(), attachmentIds: v.array(v.id("_storage")) },
  returns: v.null(),
  handler: async (ctx, args) => {
    const user = await requireUser(ctx, { allowSuspended: true });
    const t = await ctx.db.get("tickets", args.ticketId);
    if (t === null || t.userId !== user._id) fail("NOT_FOUND", "Ticket not found.");
    const body = cleanBody(args.body);
    await claimAttachments(ctx, user._id, t._id, args.attachmentIds);
    const now = Date.now();
    await ctx.db.insert("ticketMessages", { ticketId: t._id, authorId: user._id, authorRole: "user", body, attachmentIds: args.attachmentIds, createdAt: now });
    // Replying reopens a closed ticket (docs/05 §16 "Reopen by replying").
    await ctx.db.patch("tickets", t._id, { status: "open", lastMessageAt: now, unreadForAdmin: true, unreadForUser: false });
    if (t.status === "closed") {
      await writeAudit(ctx, { actorId: user._id, actorRole: "user", action: "ticket.status", targetTable: "tickets", targetId: t._id, subjectUserId: user._id, before: { status: "closed" }, after: { status: "open" } });
    }
    return null;
  },
});

export const close = mutation({
  args: { ticketId: v.id("tickets") },
  returns: v.null(),
  handler: async (ctx, args) => {
    const user = await requireUser(ctx, { allowSuspended: true });
    const t = await ctx.db.get("tickets", args.ticketId);
    if (t === null || t.userId !== user._id) fail("NOT_FOUND", "Ticket not found.");
    if (t.status === "closed") fail("INVALID_STATE", "This ticket is already closed.");
    await ctx.db.patch("tickets", t._id, { status: "closed", unreadForUser: false });
    await writeAudit(ctx, { actorId: user._id, actorRole: "user", action: "ticket.status", targetTable: "tickets", targetId: t._id, subjectUserId: user._id, before: { status: t.status }, after: { status: "closed" } });
    return null;
  },
});

export const markRead = mutation({
  args: { ticketId: v.id("tickets") },
  returns: v.null(),
  handler: async (ctx, args) => {
    const user = await requireUser(ctx, { allowSuspended: true });
    const t = await ctx.db.get("tickets", args.ticketId);
    if (t === null || t.userId !== user._id) return null;
    if (t.unreadForUser) await ctx.db.patch("tickets", t._id, { unreadForUser: false });
    return null;
  },
});

/** Contact channels for the support page card (from admin settings). */
export const contact = query({
  args: {},
  returns: v.object({ email: v.string(), phone: v.string(), whatsapp: v.string(), telegram: v.string() }),
  handler: async (ctx) => {
    await requireUser(ctx, { allowSuspended: true });
    const s = await getSettings(ctx);
    return { email: s.contact.email, phone: s.contact.phone, whatsapp: s.contact.whatsapp, telegram: s.contact.telegram };
  },
});
