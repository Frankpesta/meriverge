import { paginationOptsValidator } from "convex/server";
import { v, type Infer } from "convex/values";
import { applyMerge, tiptapToText } from "../../emails/lib/tiptapToEmail";
import { internal } from "../_generated/api";
import type { Doc, Id } from "../_generated/dataModel";
import { internalMutation, internalQuery, mutation, query, type MutationCtx, type QueryCtx } from "../_generated/server";
import { writeAudit } from "../lib/audit";
import { requireAdmin } from "../lib/auth";
import { fail } from "../lib/errors";
import { displayName } from "../lib/labels";
import { vCampaignAudience, vEmailDeliveryStatus } from "../lib/validators";

// docs/04 §14 + docs/06 §15. Node actions (render, test send, dispatch) live in emailsNode.ts.
type Audience = Infer<typeof vCampaignAudience>;
const MIN_SCHEDULE_LEAD = 5 * 60_000;
const BATCH = 100;

const contentArgs = {
  subject: v.string(),
  preheader: v.optional(v.string()),
  bodyJson: v.any(),
  ctaLabel: v.optional(v.string()),
  ctaUrl: v.optional(v.string()),
  audience: vCampaignAudience,
};

async function validateContent(ctx: QueryCtx, a: { subject: string; preheader?: string; bodyJson: unknown; ctaLabel?: string; ctaUrl?: string; audience: Audience }) {
  const subject = a.subject.replace(/[\r\n]+/g, " ").trim();
  if (subject.length < 1 || subject.length > 120) fail("VALIDATION", "Subject must be 1–120 characters.");
  const preheader = a.preheader?.replace(/[\r\n]+/g, " ").trim() || undefined;
  if (preheader && preheader.length > 150) fail("VALIDATION", "Preheader must be 150 characters or fewer.");
  if (JSON.stringify(a.bodyJson ?? null).length > 100_000) fail("VALIDATION", "The message is too long.");
  if (tiptapToText(a.bodyJson).length < 1) fail("VALIDATION", "Write the message first.");
  const ctaLabel = a.ctaLabel?.trim() || undefined;
  const ctaUrl = a.ctaUrl?.trim() || undefined;
  if (Boolean(ctaLabel) !== Boolean(ctaUrl)) fail("VALIDATION", "A button needs both a label and a link.");
  if (ctaLabel && ctaLabel.length > 40) fail("VALIDATION", "Button label must be 40 characters or fewer.");
  if (ctaUrl && !/^https:\/\/[^\s]+$/i.test(ctaUrl)) fail("VALIDATION", "The button link must start with https://");
  if (a.audience.kind === "user") {
    const u = await ctx.db.get("users", a.audience.userId);
    if (u === null || u.role === "admin") fail("VALIDATION", "Choose a customer to email.");
  }
  return { subject, preheader, bodyJson: a.bodyJson, ctaLabel, ctaUrl, audience: a.audience };
}

async function audienceLabel(ctx: QueryCtx, a: Audience): Promise<string> {
  if (a.kind === "all") return "All users";
  if (a.kind === "segment") {
    return { kyc_approved: "KYC approved", kyc_pending: "KYC pending", active_investors: "Active investors", no_deposits: "No deposits yet" }[a.segment];
  }
  const u = await ctx.db.get("users", a.userId);
  return u ? displayName(u) : "Unknown user";
}

// ── Recipients ────────────────────────────────────────────────────────────────────────────────────

type Recipient = { userId: Id<"users">; email: string; firstName: string; lastName: string; optedOut: boolean };

/** Admins, unverified and (for broadcasts) suspended users never receive admin emails. */
function isEligible(u: Doc<"users"> | null, a: Audience): u is Doc<"users"> {
  return u !== null && u.role !== "admin" && u.email !== undefined && u.emailVerificationTime !== undefined && (a.kind === "user" || u.status !== "suspended");
}

/** One page of the audience's candidate users. Admins and (for broadcasts) suspended users are excluded. */
async function audiencePage(ctx: QueryCtx, a: Audience, cursor: string | null, numItems: number) {
  let users: Array<Doc<"users"> | null>;
  let continueCursor = "";
  let isDone = true;
  if (a.kind === "user") {
    users = [await ctx.db.get("users", a.userId)];
  } else if (a.kind === "segment" && a.segment === "active_investors") {
    const page = await ctx.db.query("balances").withIndex("by_invested", (q) => q.gt("investedCents", 0)).paginate({ cursor, numItems });
    users = await Promise.all(page.page.map((b) => ctx.db.get("users", b.userId)));
    ({ continueCursor, isDone } = page);
  } else if (a.kind === "segment" && (a.segment === "kyc_approved" || a.segment === "kyc_pending")) {
    const status = a.segment === "kyc_approved" ? "approved" : "pending";
    const page = await ctx.db.query("users").withIndex("by_kycStatus", (q) => q.eq("kycStatus", status)).paginate({ cursor, numItems });
    users = page.page;
    ({ continueCursor, isDone } = page);
  } else {
    const page = await ctx.db.query("users").paginate({ cursor, numItems });
    users = page.page;
    ({ continueCursor, isDone } = page);
    if (a.kind === "segment" && a.segment === "no_deposits") {
      const keep: Doc<"users">[] = [];
      for (const u of page.page) {
        const b = await ctx.db.query("balances").withIndex("by_user", (q) => q.eq("userId", u._id)).unique();
        if ((b?.lifetimeDepositedCents ?? 0) === 0) keep.push(u);
      }
      users = keep;
    }
  }
  const recipients: Recipient[] = users.filter((u): u is Doc<"users"> => isEligible(u, a)).map((u) => ({
    userId: u._id,
    email: u.email!,
    firstName: u.firstName ?? "",
    lastName: u.lastName ?? "",
    optedOut: u.emailPrefs?.announcements === false,
  }));
  return { recipients, continueCursor, isDone };
}

const COUNT_CAP = 5000;

/** Candidate users for an audience in one bounded read (Convex allows one paginate per function). */
async function audienceCandidates(ctx: QueryCtx, a: Audience): Promise<{ users: Array<Doc<"users"> | null>; capped: boolean }> {
  if (a.kind === "user") return { users: [await ctx.db.get("users", a.userId)], capped: false };
  if (a.kind === "segment" && a.segment === "active_investors") {
    const rows = await ctx.db.query("balances").withIndex("by_invested", (q) => q.gt("investedCents", 0)).take(COUNT_CAP + 1);
    return { users: await Promise.all(rows.slice(0, COUNT_CAP).map((b) => ctx.db.get("users", b.userId))), capped: rows.length > COUNT_CAP };
  }
  if (a.kind === "segment" && (a.segment === "kyc_approved" || a.segment === "kyc_pending")) {
    const status = a.segment === "kyc_approved" ? "approved" : "pending";
    const rows = await ctx.db.query("users").withIndex("by_kycStatus", (q) => q.eq("kycStatus", status)).take(COUNT_CAP + 1);
    return { users: rows.slice(0, COUNT_CAP), capped: rows.length > COUNT_CAP };
  }
  const rows = await ctx.db.query("users").take(COUNT_CAP + 1);
  let users: Doc<"users">[] = rows.slice(0, COUNT_CAP);
  if (a.kind === "segment" && a.segment === "no_deposits") {
    const keep: Doc<"users">[] = [];
    for (const u of users) {
      const b = await ctx.db.query("balances").withIndex("by_user", (q) => q.eq("userId", u._id)).unique();
      if ((b?.lifetimeDepositedCents ?? 0) === 0) keep.push(u);
    }
    users = keep;
  }
  return { users, capped: rows.length > COUNT_CAP };
}

async function countAudience(ctx: QueryCtx, a: Audience) {
  const { users, capped } = await audienceCandidates(ctx, a);
  let count = 0;
  let optedOut = 0;
  const names: string[] = [];
  for (const u of users) {
    if (!isEligible(u, a)) continue;
    if (a.kind !== "user" && u.emailPrefs?.announcements === false) optedOut += 1;
    else count += 1;
    if (names.length < 5) names.push(displayName(u));
  }
  return { count, optedOut, names, capped };
}

export const previewRecipients = query({
  args: { audience: vCampaignAudience },
  returns: v.object({ count: v.number(), optedOut: v.number(), names: v.array(v.string()), capped: v.boolean() }),
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    return await countAudience(ctx, args.audience);
  },
});

/** Customer picker for the "Single user" audience. */
export const searchUsers = query({
  args: { term: v.string() },
  returns: v.array(v.object({ id: v.id("users"), name: v.string(), email: v.string(), publicRef: v.string() })),
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    const term = args.term.trim().toLowerCase();
    if (term.length < 2) return [];
    const rows = await ctx.db.query("users").withSearchIndex("search_users", (q) => q.search("searchText", term).eq("role", "user")).take(8);
    return rows.map((u) => ({ id: u._id, name: displayName(u), email: u.email ?? "", publicRef: u.publicRef ?? "" }));
  },
});

// ── Queries ───────────────────────────────────────────────────────────────────────────────────────

async function shape(ctx: QueryCtx, c: Doc<"emailCampaigns">) {
  const by = await ctx.db.get("users", c.createdBy);
  return {
    id: c._id,
    subject: c.subject,
    preheader: c.preheader,
    bodyJson: c.bodyJson as unknown,
    ctaLabel: c.ctaLabel,
    ctaUrl: c.ctaUrl,
    audience: c.audience,
    audienceLabel: await audienceLabel(ctx, c.audience),
    status: c.status,
    scheduledFor: c.scheduledFor,
    recipientCount: c.recipientCount,
    sentCount: c.sentCount,
    failedCount: c.failedCount,
    skippedCount: c.skippedCount,
    createdBy: by ? displayName(by) : "Unknown",
    sentAt: c.sentAt,
    createdAt: c.createdAt,
    updatedAt: c.updatedAt,
  };
}

export const list = query({
  args: { paginationOpts: paginationOptsValidator },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    const page = await ctx.db.query("emailCampaigns").withIndex("by_created").order("desc").paginate(args.paginationOpts);
    return { ...page, page: await Promise.all(page.page.map((c) => shape(ctx, c))) };
  },
});

export const get = query({
  args: { campaignId: v.string() },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    const id = ctx.db.normalizeId("emailCampaigns", args.campaignId);
    const c = id ? await ctx.db.get("emailCampaigns", id) : null;
    return c ? await shape(ctx, c) : null;
  },
});

export const deliveries = query({
  args: { campaignId: v.id("emailCampaigns"), status: v.optional(vEmailDeliveryStatus), paginationOpts: paginationOptsValidator },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    const page = await ctx.db
      .query("emailDeliveries")
      .withIndex("by_campaign", (q) => (args.status ? q.eq("campaignId", args.campaignId).eq("status", args.status) : q.eq("campaignId", args.campaignId)))
      .paginate(args.paginationOpts);
    return {
      ...page,
      page: await Promise.all(
        page.page.map(async (d) => {
          const u = d.userId ? await ctx.db.get("users", d.userId) : null;
          return { id: d._id, name: u ? displayName(u) : "—", userId: d.userId, to: d.to, status: d.status, error: d.error, createdAt: d.createdAt };
        }),
      ),
    };
  },
});

// ── Writes ────────────────────────────────────────────────────────────────────────────────────────

async function loadEditable(ctx: MutationCtx, id: Id<"emailCampaigns">) {
  const c = await ctx.db.get("emailCampaigns", id);
  if (c === null) fail("NOT_FOUND", "Email not found.");
  if (c.status !== "draft" && c.status !== "scheduled") fail("INVALID_STATE", "Only drafts and scheduled emails can be changed.");
  return c;
}

export const createDraft = mutation({
  args: contentArgs,
  returns: v.id("emailCampaigns"),
  handler: async (ctx, args) => {
    const admin = await requireAdmin(ctx);
    const content = await validateContent(ctx, args);
    const now = Date.now();
    const id = await ctx.db.insert("emailCampaigns", {
      ...content,
      status: "draft",
      recipientCount: 0,
      sentCount: 0,
      failedCount: 0,
      skippedCount: 0,
      createdBy: admin._id,
      createdAt: now,
      updatedAt: now,
    });
    await writeAudit(ctx, { actorId: admin._id, actorRole: "admin", action: "email.campaign.create", targetTable: "emailCampaigns", targetId: id, meta: { subject: content.subject, audience: content.audience } });
    return id;
  },
});

export const updateDraft = mutation({
  args: { campaignId: v.id("emailCampaigns"), ...contentArgs },
  returns: v.null(),
  handler: async (ctx, { campaignId, ...args }) => {
    const admin = await requireAdmin(ctx);
    const c = await loadEditable(ctx, campaignId);
    const content = await validateContent(ctx, args);
    await ctx.db.patch("emailCampaigns", c._id, { ...content, updatedAt: Date.now() });
    await writeAudit(ctx, {
      actorId: admin._id,
      actorRole: "admin",
      action: "email.campaign.update",
      targetTable: "emailCampaigns",
      targetId: c._id,
      before: { subject: c.subject, audience: c.audience },
      after: { subject: content.subject, audience: content.audience },
    });
    return null;
  },
});

export const duplicate = mutation({
  args: { campaignId: v.id("emailCampaigns") },
  returns: v.id("emailCampaigns"),
  handler: async (ctx, args) => {
    const admin = await requireAdmin(ctx);
    const c = await ctx.db.get("emailCampaigns", args.campaignId);
    if (c === null) fail("NOT_FOUND", "Email not found.");
    const now = Date.now();
    const id = await ctx.db.insert("emailCampaigns", {
      subject: c.subject,
      preheader: c.preheader,
      bodyJson: c.bodyJson,
      ctaLabel: c.ctaLabel,
      ctaUrl: c.ctaUrl,
      audience: c.audience,
      status: "draft",
      recipientCount: 0,
      sentCount: 0,
      failedCount: 0,
      skippedCount: 0,
      createdBy: admin._id,
      createdAt: now,
      updatedAt: now,
    });
    await writeAudit(ctx, { actorId: admin._id, actorRole: "admin", action: "email.campaign.create", targetTable: "emailCampaigns", targetId: id, meta: { duplicatedFrom: c._id } });
    return id;
  },
});

export const schedule = mutation({
  args: { campaignId: v.id("emailCampaigns"), scheduledFor: v.number() },
  returns: v.null(),
  handler: async (ctx, args) => {
    const admin = await requireAdmin(ctx);
    const c = await loadEditable(ctx, args.campaignId);
    if (args.scheduledFor < Date.now() + MIN_SCHEDULE_LEAD) fail("VALIDATION", "Schedule at least 5 minutes from now.");
    await ctx.db.patch("emailCampaigns", c._id, { status: "scheduled", scheduledFor: args.scheduledFor, updatedAt: Date.now() });
    await writeAudit(ctx, { actorId: admin._id, actorRole: "admin", action: "email.campaign.schedule", targetTable: "emailCampaigns", targetId: c._id, before: { status: c.status }, after: { status: "scheduled", scheduledFor: args.scheduledFor } });
    return null;
  },
});

export const cancel = mutation({
  args: { campaignId: v.id("emailCampaigns") },
  returns: v.null(),
  handler: async (ctx, args) => {
    const admin = await requireAdmin(ctx);
    const c = await loadEditable(ctx, args.campaignId);
    await ctx.db.patch("emailCampaigns", c._id, { status: "cancelled", updatedAt: Date.now() });
    await writeAudit(ctx, { actorId: admin._id, actorRole: "admin", action: "email.campaign.cancel", targetTable: "emailCampaigns", targetId: c._id, before: { status: c.status }, after: { status: "cancelled" } });
    return null;
  },
});

/** draft/scheduled → sending. Shared by sendNow and the scheduled cron. */
async function startSending(ctx: MutationCtx, c: Doc<"emailCampaigns">) {
  if (c.audience.kind !== "user") {
    const sending = await ctx.db.query("emailCampaigns").withIndex("by_status_time", (q) => q.eq("status", "sending")).take(50);
    if (sending.some((s) => s.audience.kind !== "user")) {
      fail("INVALID_STATE", "Another broadcast is still sending. Try again when it finishes.");
    }
  }
  const { count } = await countAudience(ctx, c.audience);
  if (count === 0 && c.audience.kind === "user") fail("VALIDATION", "This customer can't receive email.");
  await ctx.db.patch("emailCampaigns", c._id, { status: "sending", recipientCount: count, updatedAt: Date.now() });
  if (c.audience.kind === "user") {
    // Direct email: also an in-app notification (docs/04 §14), merged for this user. Always delivered.
    const u = await ctx.db.get("users", c.audience.userId);
    const merge = { firstName: u?.firstName ?? "", lastName: u?.lastName ?? "", email: u?.email ?? "" };
    const text = applyMerge(tiptapToText(c.bodyJson), merge);
    await ctx.db.insert("notifications", {
      userId: c.audience.userId,
      kind: "admin_message",
      title: applyMerge(c.subject, merge).trim() || "Message from Meriverge",
      body: text.length > 140 ? `${text.slice(0, 137)}…` : text,
      createdAt: Date.now(),
    });
  }
  await ctx.scheduler.runAfter(0, internal.admin.emailsNode.dispatch, { campaignId: c._id, cursor: null });
}

export const sendNow = mutation({
  args: { campaignId: v.id("emailCampaigns") },
  returns: v.null(),
  handler: async (ctx, args) => {
    const admin = await requireAdmin(ctx);
    const c = await loadEditable(ctx, args.campaignId);
    await startSending(ctx, c);
    await writeAudit(ctx, {
      actorId: admin._id,
      actorRole: "admin",
      action: c.audience.kind === "user" ? "email.direct.send" : "email.campaign.send",
      targetTable: "emailCampaigns",
      targetId: c._id,
      subjectUserId: c.audience.kind === "user" ? c.audience.userId : undefined,
      before: { status: c.status },
      after: { status: "sending" },
    });
    return null;
  },
});

// ── Internal (cron + node actions) ──────────────────────────────────────────────────────────────────

/** Cron (5 min): starts scheduled emails that are due. One failure doesn't block the others. */
export const dispatchScheduled = internalMutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    const due = await ctx.db
      .query("emailCampaigns")
      .withIndex("by_status_time", (q) => q.eq("status", "scheduled").lte("scheduledFor", Date.now()))
      .take(20);
    for (const c of due) {
      await ctx.scheduler.runAfter(0, internal.admin.emails.startScheduled, { campaignId: c._id });
    }
    return null;
  },
});

export const startScheduled = internalMutation({
  args: { campaignId: v.id("emailCampaigns") },
  returns: v.null(),
  handler: async (ctx, args) => {
    const c = await ctx.db.get("emailCampaigns", args.campaignId);
    if (c === null || c.status !== "scheduled") return null;
    try {
      await startSending(ctx, c);
    } catch {
      // Another broadcast is sending: try again on the next cron tick.
      return null;
    }
    await writeAudit(ctx, { actorRole: "system", action: "email.campaign.send", targetTable: "emailCampaigns", targetId: c._id, before: { status: "scheduled" }, after: { status: "sending" } });
    return null;
  },
});

export const campaignPage = internalQuery({
  args: { campaignId: v.id("emailCampaigns"), cursor: v.union(v.string(), v.null()) },
  handler: async (ctx, args) => {
    const c = await ctx.db.get("emailCampaigns", args.campaignId);
    if (c === null) return null;
    const page = await audiencePage(ctx, c.audience, args.cursor, BATCH);
    return {
      campaign: { status: c.status, subject: c.subject, preheader: c.preheader, bodyJson: c.bodyJson as unknown, ctaLabel: c.ctaLabel, ctaUrl: c.ctaUrl, broadcast: c.audience.kind !== "user" },
      ...page,
    };
  },
});

export const recordBatch = internalMutation({
  args: {
    campaignId: v.id("emailCampaigns"),
    template: v.string(),
    deliveries: v.array(v.object({ userId: v.id("users"), to: v.string(), status: vEmailDeliveryStatus, resendId: v.optional(v.string()), error: v.optional(v.string()) })),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const c = await ctx.db.get("emailCampaigns", args.campaignId);
    if (c === null) return null;
    const now = Date.now();
    let sent = 0;
    let failed = 0;
    let skipped = 0;
    for (const d of args.deliveries) {
      await ctx.db.insert("emailDeliveries", { campaignId: c._id, template: args.template, ...d, createdAt: now });
      if (d.status === "sent") sent += 1;
      else if (d.status === "failed") failed += 1;
      else if (d.status === "skipped") skipped += 1;
    }
    await ctx.db.patch("emailCampaigns", c._id, {
      sentCount: c.sentCount + sent,
      failedCount: c.failedCount + failed,
      skippedCount: c.skippedCount + skipped,
      updatedAt: now,
    });
    return null;
  },
});

export const finish = internalMutation({
  args: { campaignId: v.id("emailCampaigns") },
  returns: v.null(),
  handler: async (ctx, args) => {
    const c = await ctx.db.get("emailCampaigns", args.campaignId);
    if (c === null || c.status !== "sending") return null;
    const status = c.sentCount === 0 && c.failedCount > 0 ? "failed" : "sent";
    await ctx.db.patch("emailCampaigns", c._id, { status, sentAt: Date.now(), updatedAt: Date.now() });
    await writeAudit(ctx, { actorRole: "system", action: "email.campaign.finish", targetTable: "emailCampaigns", targetId: c._id, after: { status, sent: c.sentCount, failed: c.failedCount, skipped: c.skippedCount } });
    return null;
  },
});

/** The acting admin, for actions (test send / preview). */
export const actor = internalQuery({
  args: {},
  returns: v.object({ id: v.id("users"), email: v.string(), firstName: v.string(), lastName: v.string() }),
  handler: async (ctx) => {
    const admin = await requireAdmin(ctx);
    return { id: admin._id, email: admin.email ?? "", firstName: admin.firstName ?? "", lastName: admin.lastName ?? "" };
  },
});

export const auditTest = internalMutation({
  args: { adminId: v.id("users"), campaignId: v.id("emailCampaigns") },
  returns: v.null(),
  handler: async (ctx, args) => {
    await writeAudit(ctx, { actorId: args.adminId, actorRole: "admin", action: "email.campaign.test", targetTable: "emailCampaigns", targetId: args.campaignId });
    return null;
  },
});

/** One-click unsubscribe (called by the HTTP action after the HMAC check). */
export const unsubscribe = internalMutation({
  args: { userId: v.id("users") },
  returns: v.boolean(),
  handler: async (ctx, args) => {
    const u = await ctx.db.get("users", args.userId);
    if (u === null) return false;
    const prefs = u.emailPrefs ?? { earnings: true, announcements: true };
    if (prefs.announcements) {
      await ctx.db.patch("users", u._id, { emailPrefs: { ...prefs, announcements: false } });
      await writeAudit(ctx, { actorId: u._id, actorRole: "user", action: "email.unsubscribe", targetTable: "users", targetId: u._id, subjectUserId: u._id });
    }
    return true;
  },
});
