import { paginationOptsValidator } from "convex/server";
import { v } from "convex/values";
import type { Doc } from "../_generated/dataModel";
import { mutation, query, type QueryCtx } from "../_generated/server";
import { writeAudit } from "../lib/audit";
import { requireAdmin } from "../lib/auth";
import { fail } from "../lib/errors";
import { displayName, initials } from "../lib/labels";
import { getBalanceRow } from "../lib/ledger";
import { notify } from "../lib/notify";
import { claimAttachments, cleanBody, loadMessages, ticketRow } from "../lib/support";
import { vTicketPriority, vTicketStatus } from "../lib/validators";

// docs/06 §14 + docs/04 §12. Admin replies set `answered` and email the user. Every write is audited (rule 3).

async function withUser(ctx: QueryCtx, t: Doc<"tickets">) {
  const u = await ctx.db.get("users", t.userId);
  return {
    ...ticketRow(t),
    unread: t.unreadForAdmin,
    user: { id: t.userId, name: u ? displayName(u) : "Unknown", initials: u ? initials(u) : "?", email: u?.email ?? "" },
  };
}

export const list = query({
  args: {
    filter: v.union(v.literal("open"), v.literal("answered"), v.literal("closed"), v.literal("high")),
    search: v.optional(v.string()),
    paginationOpts: paginationOptsValidator,
  },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    const term = args.search?.trim();
    if (term) {
      let rows: Doc<"tickets">[] = [];
      const num = /^#?T?-?(\d+)$/i.exec(term);
      if (num) {
        const t = await ctx.db.query("tickets").withIndex("by_number", (q) => q.eq("number", Number(num[1]))).unique();
        rows = t ? [t] : [];
      } else if (term.includes("@")) {
        const u = await ctx.db.query("users").withIndex("email", (q) => q.eq("email", term.toLowerCase())).unique();
        rows = u ? await ctx.db.query("tickets").withIndex("by_user", (q) => q.eq("userId", u._id)).order("desc").take(50) : [];
      }
      return { page: await Promise.all(rows.map((t) => withUser(ctx, t))), isDone: true, continueCursor: "" };
    }
    if (args.filter === "high") {
      // High priority among open tickets (the ones waiting on us).
      const page = await ctx.db
        .query("tickets")
        .withIndex("by_status", (q) => q.eq("status", "open"))
        .order("desc")
        // eslint-disable-next-line @convex-dev/no-filter-in-query -- small set (open tickets); no status+priority index needed
        .filter((q) => q.eq(q.field("priority"), "high"))
        .paginate(args.paginationOpts);
      return { ...page, page: await Promise.all(page.page.map((t) => withUser(ctx, t))) };
    }
    const status = args.filter;
    const page = await ctx.db.query("tickets").withIndex("by_status", (q) => q.eq("status", status)).order(status === "open" ? "asc" : "desc").paginate(args.paginationOpts);
    return { ...page, page: await Promise.all(page.page.map((t) => withUser(ctx, t))) };
  },
});

export const counts = query({
  args: {},
  returns: v.object({ open: v.number(), answered: v.number(), closed: v.number(), high: v.number() }),
  handler: async (ctx) => {
    await requireAdmin(ctx);
    const CAP = 1001;
    const open = await ctx.db.query("tickets").withIndex("by_status", (q) => q.eq("status", "open")).take(CAP);
    return {
      open: open.length,
      answered: (await ctx.db.query("tickets").withIndex("by_status", (q) => q.eq("status", "answered")).take(CAP)).length,
      closed: (await ctx.db.query("tickets").withIndex("by_status", (q) => q.eq("status", "closed")).take(CAP)).length,
      high: open.filter((t) => t.priority === "high").length,
    };
  },
});

export const get = query({
  args: { ticketId: v.string() },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    const id = ctx.db.normalizeId("tickets", args.ticketId);
    const t = id ? await ctx.db.get("tickets", id) : null;
    if (t === null) return null;
    const u = await ctx.db.get("users", t.userId);
    const b = await getBalanceRow(ctx, t.userId);
    const deposits = await ctx.db.query("deposits").withIndex("by_user_time", (q) => q.eq("userId", t.userId)).order("desc").take(3);
    const withdrawals = await ctx.db.query("withdrawals").withIndex("by_user_time", (q) => q.eq("userId", t.userId)).order("desc").take(3);
    return {
      ticket: { ...ticketRow(t), unread: t.unreadForAdmin },
      messages: await loadMessages(ctx, t, "admin"),
      user: {
        id: t.userId,
        name: u ? displayName(u) : "Unknown",
        initials: u ? initials(u) : "?",
        email: u?.email ?? "",
        publicRef: u?.publicRef ?? "",
        kycStatus: u?.kycStatus ?? "not_submitted",
        status: u?.status ?? "active",
        availableCents: (b?.availableCents ?? 0) + (b?.earningsCents ?? 0),
        investedCents: b?.investedCents ?? 0,
        pendingWithdrawalCents: b?.pendingWithdrawalCents ?? 0,
      },
      recent: [
        ...deposits.map((d) => ({ kind: "deposit" as const, id: d._id as string, ref: d.ref, status: d.status as string, amountCents: d.claimedCents, at: d.createdAt, href: `/admin/deposits/${d._id}` })),
        ...withdrawals.map((w) => ({ kind: "withdrawal" as const, id: w._id as string, ref: w.ref, status: w.status as string, amountCents: w.amountCents, at: w.createdAt, href: `/admin/withdrawals/${w._id}` })),
      ].sort((a, b2) => b2.at - a.at),
    };
  },
});

export const reply = mutation({
  args: { ticketId: v.id("tickets"), body: v.string(), attachmentIds: v.array(v.id("_storage")) },
  returns: v.null(),
  handler: async (ctx, args) => {
    const admin = await requireAdmin(ctx);
    const t = await ctx.db.get("tickets", args.ticketId);
    if (t === null) fail("NOT_FOUND", "Ticket not found.");
    const body = cleanBody(args.body);
    await claimAttachments(ctx, admin._id, t._id, args.attachmentIds);
    const now = Date.now();
    const messageId = await ctx.db.insert("ticketMessages", { ticketId: t._id, authorId: admin._id, authorRole: "admin", body, attachmentIds: args.attachmentIds, createdAt: now });
    await ctx.db.patch("tickets", t._id, { status: "answered", lastMessageAt: now, unreadForUser: true, unreadForAdmin: false });
    await writeAudit(ctx, {
      actorId: admin._id,
      actorRole: "admin",
      action: "ticket.reply",
      targetTable: "ticketMessages",
      targetId: messageId,
      subjectUserId: t.userId,
      before: { status: t.status },
      after: { status: "answered" },
    });
    await notify(ctx, t.userId, {
      kind: "support_reply",
      title: `New reply on T-${t.number}`,
      body: body.length > 140 ? `${body.slice(0, 137)}…` : body,
      href: `/dashboard/support/${t._id}`,
      email: {
        template: "support.reply",
        category: "critical",
        props: { subject: t.subject, number: t.number, ticketId: t._id, excerpt: body.length > 400 ? `${body.slice(0, 397)}…` : body },
      },
    });
    return null;
  },
});

export const setStatus = mutation({
  args: { ticketId: v.id("tickets"), status: vTicketStatus },
  returns: v.null(),
  handler: async (ctx, args) => {
    const admin = await requireAdmin(ctx);
    const t = await ctx.db.get("tickets", args.ticketId);
    if (t === null) fail("NOT_FOUND", "Ticket not found.");
    if (t.status === args.status) return null;
    await ctx.db.patch("tickets", t._id, { status: args.status, ...(args.status === "closed" ? { unreadForAdmin: false } : {}) });
    await writeAudit(ctx, { actorId: admin._id, actorRole: "admin", action: "ticket.status", targetTable: "tickets", targetId: t._id, subjectUserId: t.userId, before: { status: t.status }, after: { status: args.status } });
    return null;
  },
});

export const setPriority = mutation({
  args: { ticketId: v.id("tickets"), priority: vTicketPriority },
  returns: v.null(),
  handler: async (ctx, args) => {
    const admin = await requireAdmin(ctx);
    const t = await ctx.db.get("tickets", args.ticketId);
    if (t === null) fail("NOT_FOUND", "Ticket not found.");
    if (t.priority === args.priority) return null;
    await ctx.db.patch("tickets", t._id, { priority: args.priority });
    await writeAudit(ctx, { actorId: admin._id, actorRole: "admin", action: "ticket.priority", targetTable: "tickets", targetId: t._id, subjectUserId: t.userId, before: { priority: t.priority }, after: { priority: args.priority } });
    return null;
  },
});

/** Opening a ticket clears its unread flag (audited like every admin write; only when it actually changes). */
export const markRead = mutation({
  args: { ticketId: v.id("tickets") },
  returns: v.null(),
  handler: async (ctx, args) => {
    const admin = await requireAdmin(ctx);
    const t = await ctx.db.get("tickets", args.ticketId);
    if (!t?.unreadForAdmin) return null;
    await ctx.db.patch("tickets", t._id, { unreadForAdmin: false });
    await writeAudit(ctx, { actorId: admin._id, actorRole: "admin", action: "ticket.read", targetTable: "tickets", targetId: t._id, subjectUserId: t.userId });
    return null;
  },
});
