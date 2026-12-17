import { paginationOptsValidator } from "convex/server";
import { v } from "convex/values";
import type { Doc, Id } from "../_generated/dataModel";
import { mutation, query, type QueryCtx } from "../_generated/server";
import { shapeInvestment } from "../investments";
import { beforeOf, shapeAdminEntry } from "../lib/adminLedger";
import { writeAudit } from "../lib/audit";
import { requireAdmin } from "../lib/auth";
import { fail } from "../lib/errors";
import { displayName, initials } from "../lib/labels";
import { getBalanceRow, postLedgerEntry } from "../lib/ledger";
import { assertCents, MAX_SINGLE_AMOUNT_CENTS } from "../lib/money";
import { notify } from "../lib/notify";
import { buildPortfolio } from "../lib/portfolio";
import { nextRef } from "../lib/refs";
import { buildSearchText } from "../lib/users";

// docs/06 §2–3 + docs/04 §11. Every write here is audited (rule 3); balance changes go through the ledger (rule 2).

export const vUserFilter = v.union(
  v.literal("all"),
  v.literal("kyc_pending"),
  v.literal("kyc_approved"),
  v.literal("investors"),
  v.literal("suspended"),
  v.literal("admins"),
);

async function userRow(ctx: QueryCtx, u: Doc<"users">) {
  const b = await getBalanceRow(ctx, u._id);
  return {
    id: u._id,
    name: displayName(u),
    initials: initials(u),
    email: u.email ?? "",
    publicRef: u.publicRef ?? "",
    kycStatus: u.kycStatus ?? "not_submitted",
    status: u.status ?? "active",
    role: u.role ?? "user",
    availableCents: b?.availableCents ?? 0,
    earningsCents: b?.earningsCents ?? 0,
    investedCents: b?.investedCents ?? 0,
    pendingWithdrawalCents: b?.pendingWithdrawalCents ?? 0,
    joinedAt: u._creationTime,
    lastSeenAt: u.lastSeenAt,
  };
}

export const list = query({
  args: { filter: vUserFilter, search: v.optional(v.string()), paginationOpts: paginationOptsValidator },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    const term = args.search?.trim().toLowerCase();
    if (term) {
      const page = await ctx.db
        .query("users")
        .withSearchIndex("search_users", (q) => {
          const s = q.search("searchText", term);
          if (args.filter === "kyc_pending") return s.eq("kycStatus", "pending");
          if (args.filter === "kyc_approved") return s.eq("kycStatus", "approved");
          if (args.filter === "suspended") return s.eq("status", "suspended");
          if (args.filter === "admins") return s.eq("role", "admin");
          return s;
        })
        .paginate(args.paginationOpts);
      const rows = await Promise.all(page.page.map((u) => userRow(ctx, u)));
      return { ...page, page: args.filter === "investors" ? rows.filter((r) => r.investedCents > 0) : rows };
    }
    if (args.filter === "investors") {
      const page = await ctx.db
        .query("balances")
        .withIndex("by_invested", (q) => q.gt("investedCents", 0))
        .order("desc")
        .paginate(args.paginationOpts);
      const users = await Promise.all(page.page.map((b) => ctx.db.get("users", b.userId)));
      return { ...page, page: await Promise.all(users.filter((u): u is Doc<"users"> => u !== null).map((u) => userRow(ctx, u))) };
    }
    const base = ctx.db.query("users");
    const q =
      args.filter === "kyc_pending"
        ? base.withIndex("by_kycStatus", (i) => i.eq("kycStatus", "pending"))
        : args.filter === "kyc_approved"
          ? base.withIndex("by_kycStatus", (i) => i.eq("kycStatus", "approved"))
          : args.filter === "suspended"
            ? base.withIndex("by_status", (i) => i.eq("status", "suspended"))
            : args.filter === "admins"
              ? base.withIndex("by_role", (i) => i.eq("role", "admin"))
              : base;
    const page = await q.order("desc").paginate(args.paginationOpts);
    return { ...page, page: await Promise.all(page.page.map((u) => userRow(ctx, u))) };
  },
});

/** Filter chip counts, bounded at 1,000 (the UI shows "1,000+"). */
export const counts = query({
  args: {},
  returns: v.object({ all: v.number(), kyc_pending: v.number(), kyc_approved: v.number(), investors: v.number(), suspended: v.number(), admins: v.number() }),
  handler: async (ctx) => {
    await requireAdmin(ctx);
    const CAP = 1001;
    const n = async (p: Promise<unknown[]>) => Math.min((await p).length, CAP);
    return {
      all: await n(ctx.db.query("users").take(CAP)),
      kyc_pending: await n(ctx.db.query("users").withIndex("by_kycStatus", (q) => q.eq("kycStatus", "pending")).take(CAP)),
      kyc_approved: await n(ctx.db.query("users").withIndex("by_kycStatus", (q) => q.eq("kycStatus", "approved")).take(CAP)),
      investors: await n(ctx.db.query("balances").withIndex("by_invested", (q) => q.gt("investedCents", 0)).take(CAP)),
      suspended: await n(ctx.db.query("users").withIndex("by_status", (q) => q.eq("status", "suspended")).take(CAP)),
      admins: await n(ctx.db.query("users").withIndex("by_role", (q) => q.eq("role", "admin")).take(CAP)),
    };
  },
});

/** Full profile header + Overview tab. `now` is the client clock rounded to the minute. */
export const get = query({
  args: { userId: v.string(), now: v.number() },
  handler: async (ctx, args) => {
    const admin = await requireAdmin(ctx);
    const id = ctx.db.normalizeId("users", args.userId);
    const u = id ? await ctx.db.get("users", id) : null;
    if (u === null) return null;
    const b = await getBalanceRow(ctx, u._id);
    const referrer = u.referredBy ? await ctx.db.get("users", u.referredBy) : null;
    const entries = await ctx.db.query("ledgerEntries").withIndex("by_user_time", (q) => q.eq("userId", u._id)).order("desc").take(5000);
    const recent = await Promise.all(entries.slice(0, 10).map((e) => shapeAdminEntry(ctx, e)));
    entries.reverse();
    const { series } = buildPortfolio(entries, args.now);
    const active = await ctx.db.query("investments").withIndex("by_user_status", (q) => q.eq("userId", u._id).eq("status", "active")).take(500);
    const latestKyc = await ctx.db.query("kycSubmissions").withIndex("by_user", (q) => q.eq("userId", u._id)).order("desc").first();
    return {
      ...(await userRow(ctx, u)),
      firstName: u.firstName ?? "",
      lastName: u.lastName ?? "",
      phone: u.phone ?? "",
      country: u.country ?? "",
      referralCode: u.referralCode ?? "",
      referredBy: referrer ? { id: referrer._id, name: displayName(referrer) } : null,
      twoFactorEnabled: u.twoFactorEnabled === true,
      suspendedReason: u.suspendedReason,
      suspendedReasonVisible: u.suspendedReasonVisible === true,
      emailVerified: u.emailVerificationTime !== undefined,
      isSelf: u._id === admin._id,
      latestKycId: latestKyc?._id ?? null,
      balances: {
        availableCents: b?.availableCents ?? 0,
        earningsCents: b?.earningsCents ?? 0,
        investedCents: b?.investedCents ?? 0,
        pendingWithdrawalCents: b?.pendingWithdrawalCents ?? 0,
        lifetimeDepositedCents: b?.lifetimeDepositedCents ?? 0,
        lifetimeWithdrawnCents: b?.lifetimeWithdrawnCents ?? 0,
        lifetimeEarningsCents: b?.lifetimeEarningsCents ?? 0,
        lifetimeReferralCents: b?.lifetimeReferralCents ?? 0,
      },
      series: series.map((p) => ({ t: p.t, total: p.total, invested: p.invested })),
      activeInvestments: { count: active.length, principalCents: active.reduce((s, i) => s + i.principalCents, 0) },
      recent,
    };
  },
});

// ── Profile tabs ──────────────────────────────────────────────────────────────────────────────────

export const ledger = query({
  args: { userId: v.id("users"), paginationOpts: paginationOptsValidator },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    const page = await ctx.db.query("ledgerEntries").withIndex("by_user_time", (q) => q.eq("userId", args.userId)).order("desc").paginate(args.paginationOpts);
    const cache = new Map<string, Doc<"users"> | null>();
    return { ...page, page: await Promise.all(page.page.map(async (e) => ({ ...(await shapeAdminEntry(ctx, e, cache)), before: beforeOf(e) }))) };
  },
});

export const deposits = query({
  args: { userId: v.id("users"), paginationOpts: paginationOptsValidator },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    const page = await ctx.db.query("deposits").withIndex("by_user_time", (q) => q.eq("userId", args.userId)).order("desc").paginate(args.paginationOpts);
    return {
      ...page,
      page: page.page.map((d) => ({ id: d._id, ref: d.ref, status: d.status, coin: d.coin, network: d.network, claimedCents: d.claimedCents, creditedCents: d.creditedCents, createdAt: d.createdAt })),
    };
  },
});

export const withdrawals = query({
  args: { userId: v.id("users"), paginationOpts: paginationOptsValidator },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    const page = await ctx.db.query("withdrawals").withIndex("by_user_time", (q) => q.eq("userId", args.userId)).order("desc").paginate(args.paginationOpts);
    return {
      ...page,
      page: page.page.map((w) => ({ id: w._id, ref: w.ref, status: w.status, coin: w.coin, network: w.network, amountCents: w.amountCents, netCents: w.netCents, createdAt: w.createdAt })),
    };
  },
});

export const investments = query({
  args: { userId: v.id("users"), paginationOpts: paginationOptsValidator },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    const page = await ctx.db.query("investments").withIndex("by_user_time", (q) => q.eq("userId", args.userId)).order("desc").paginate(args.paginationOpts);
    return { ...page, page: await Promise.all(page.page.map((i) => shapeInvestment(ctx, i))) };
  },
});

export const kyc = query({
  args: { userId: v.id("users") },
  returns: v.array(v.object({ id: v.id("kycSubmissions"), status: v.string(), submittedAt: v.number(), reviewedAt: v.optional(v.number()) })),
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    const rows = await ctx.db.query("kycSubmissions").withIndex("by_user", (q) => q.eq("userId", args.userId)).order("desc").take(50);
    return rows.map((s) => ({ id: s._id, status: s.status, submittedAt: s.submittedAt, reviewedAt: s.reviewedAt }));
  },
});

export const referrals = query({
  args: { userId: v.id("users") },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    const referred = await ctx.db.query("users").withIndex("by_referredBy", (q) => q.eq("referredBy", args.userId)).take(500);
    const rewards = await ctx.db.query("referralRewards").withIndex("by_referrer", (q) => q.eq("referrerId", args.userId)).take(500);
    const byUser = new Map(rewards.map((r) => [r.referredUserId as string, r]));
    return referred
      .map((u) => {
        const r = byUser.get(u._id);
        return { id: u._id, name: displayName(u), email: u.email ?? "", joinedAt: u._creationTime, kycStatus: u.kycStatus ?? "not_submitted", rewardCents: r?.amountCents ?? null, rewardedAt: r?.createdAt ?? null };
      })
      .sort((a, b) => b.joinedAt - a.joinedAt);
  },
});

export const tickets = query({
  args: { userId: v.id("users") },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    const rows = await ctx.db.query("tickets").withIndex("by_user", (q) => q.eq("userId", args.userId)).order("desc").take(100);
    return rows.map((t) => ({ id: t._id, number: t.number, subject: t.subject, status: t.status, priority: t.priority, lastMessageAt: t.lastMessageAt }));
  },
});

export const emails = query({
  args: { userId: v.id("users"), paginationOpts: paginationOptsValidator },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    const page = await ctx.db.query("emailDeliveries").withIndex("by_user", (q) => q.eq("userId", args.userId)).order("desc").paginate(args.paginationOpts);
    return { ...page, page: page.page.map((d) => ({ id: d._id, template: d.template, campaignId: d.campaignId, status: d.status, error: d.error, createdAt: d.createdAt })) };
  },
});

// ── Writes ────────────────────────────────────────────────────────────────────────────────────────

async function loadTarget(ctx: QueryCtx, userId: Id<"users">) {
  const u = await ctx.db.get("users", userId);
  if (u === null) fail("NOT_FOUND", "User not found.");
  return u;
}

/** docs/04 §11. D51: admins can't adjust their own balance, and admin accounts hold no balances. */
export const adjustBalance = mutation({
  args: {
    userId: v.id("users"),
    bucket: v.union(v.literal("available"), v.literal("earnings")),
    direction: v.union(v.literal("credit"), v.literal("debit")),
    amountCents: v.number(),
    reason: v.string(),
    notifyUser: v.boolean(),
    userFacingNote: v.optional(v.string()),
  },
  returns: v.object({ ref: v.string(), afterCents: v.number() }),
  handler: async (ctx, args) => {
    const admin = await requireAdmin(ctx);
    const user = await loadTarget(ctx, args.userId);
    if (user._id === admin._id) fail("FORBIDDEN", "You can't adjust your own balance.");
    if (user.role === "admin") fail("FORBIDDEN", "Admin accounts don't hold balances.");
    assertCents(args.amountCents);
    if (args.amountCents <= 0) fail("VALIDATION", "Enter an amount greater than $0.00.");
    if (args.amountCents > MAX_SINGLE_AMOUNT_CENTS) fail("VALIDATION", "That amount is too large for a single adjustment.");
    const reason = args.reason.trim();
    if (reason.length < 10) fail("VALIDATION", "Give a reason of at least 10 characters.");
    if (reason.length > 1000) fail("VALIDATION", "Keep the reason under 1,000 characters.");
    const note = args.userFacingNote?.trim() || undefined;
    if (note && note.length > 200) fail("VALIDATION", "Keep the note under 200 characters.");

    const before = await getBalanceRow(ctx, user._id);
    const current = args.bucket === "available" ? (before?.availableCents ?? 0) : (before?.earningsCents ?? 0);
    const delta = args.direction === "credit" ? args.amountCents : -args.amountCents;
    if (current + delta < 0) {
      fail("INSUFFICIENT_FUNDS", `This debit would take ${args.bucket} below $0.00.`);
    }

    const ref = await nextRef(ctx, "ADJ");
    const now = Date.now();
    const adjustmentId = await ctx.db.insert("adjustments", {
      userId: user._id,
      ref,
      bucket: args.bucket,
      direction: args.direction,
      amountCents: args.amountCents,
      reason,
      notifyUser: args.notifyUser,
      userFacingNote: note,
      adminId: admin._id,
      createdAt: now,
    });
    const entry = await postLedgerEntry(ctx, {
      userId: user._id,
      type: args.direction === "credit" ? "admin_credit" : "admin_debit",
      ref,
      description: note ?? "Balance adjustment",
      dAvailable: args.bucket === "available" ? delta : 0,
      dEarnings: args.bucket === "earnings" ? delta : 0,
      links: { adjustmentId },
      createdBy: admin._id,
    });
    await writeAudit(ctx, {
      actorId: admin._id,
      actorRole: "admin",
      action: "balance.adjust",
      targetTable: "adjustments",
      targetId: adjustmentId,
      subjectUserId: user._id,
      reason,
      before: before ? { available: before.availableCents, earnings: before.earningsCents, invested: before.investedCents, pendingWithdrawal: before.pendingWithdrawalCents } : null,
      after: entry.after,
      meta: { ref, bucket: args.bucket, direction: args.direction, amountCents: args.amountCents, notifyUser: args.notifyUser },
    });
    if (args.notifyUser) {
      const verb = args.direction === "credit" ? "credited to" : "debited from";
      await notify(ctx, user._id, {
        kind: "balance_adjusted",
        title: "Your balance was updated",
        body: `$${(args.amountCents / 100).toFixed(2)} was ${verb} your ${args.bucket} balance.${note ? ` ${note}` : ""}`,
        href: `/dashboard/transactions/${entry.entryId}`,
        email: {
          template: "balance.adjusted",
          category: "critical",
          props: { direction: args.direction, bucket: args.bucket, amountCents: args.amountCents, note: note ?? "", ref, entryId: entry.entryId },
        },
      });
    }
    return { ref, afterCents: current + delta };
  },
});

export const suspend = mutation({
  args: { userId: v.id("users"), reason: v.string(), showReasonToUser: v.boolean() },
  returns: v.null(),
  handler: async (ctx, args) => {
    const admin = await requireAdmin(ctx);
    const user = await loadTarget(ctx, args.userId);
    if (user._id === admin._id) fail("FORBIDDEN", "You can't suspend your own account.");
    if (user.status === "suspended") fail("INVALID_STATE", "This account is already suspended.");
    const reason = args.reason.trim();
    if (reason.length < 10) fail("VALIDATION", "Give a reason of at least 10 characters.");
    await ctx.db.patch("users", user._id, { status: "suspended", suspendedReason: reason, suspendedReasonVisible: args.showReasonToUser });
    await writeAudit(ctx, {
      actorId: admin._id,
      actorRole: "admin",
      action: "user.suspend",
      targetTable: "users",
      targetId: user._id,
      subjectUserId: user._id,
      reason,
      before: { status: user.status ?? "active" },
      after: { status: "suspended", showReasonToUser: args.showReasonToUser },
    });
    await notify(ctx, user._id, {
      kind: "account_suspended",
      title: "Your account is suspended",
      body: args.showReasonToUser ? reason : "Please contact support for details.",
      href: "/dashboard/suspended",
      email: { template: "account.suspended", category: "critical", props: { reason: args.showReasonToUser ? reason : "" } },
    });
    return null;
  },
});

export const unsuspend = mutation({
  args: { userId: v.id("users") },
  returns: v.null(),
  handler: async (ctx, args) => {
    const admin = await requireAdmin(ctx);
    const user = await loadTarget(ctx, args.userId);
    if (user.status !== "suspended") fail("INVALID_STATE", "This account isn't suspended.");
    await ctx.db.patch("users", user._id, { status: "active", suspendedReason: undefined, suspendedReasonVisible: undefined });
    await writeAudit(ctx, {
      actorId: admin._id,
      actorRole: "admin",
      action: "user.unsuspend",
      targetTable: "users",
      targetId: user._id,
      subjectUserId: user._id,
      before: { status: "suspended", reason: user.suspendedReason },
      after: { status: "active" },
    });
    await notify(ctx, user._id, {
      kind: "account_reactivated",
      title: "Your account is active again",
      body: "You can use Meriverge as normal.",
      href: "/dashboard",
      email: { template: "account.reactivated", category: "critical", props: {} },
    });
    return null;
  },
});

export const resetTwoFactor = mutation({
  args: { userId: v.id("users") },
  returns: v.null(),
  handler: async (ctx, args) => {
    const admin = await requireAdmin(ctx);
    const user = await loadTarget(ctx, args.userId);
    if (user._id === admin._id) fail("FORBIDDEN", "Use your own account page to change your two-factor settings.");
    if (user.twoFactorEnabled !== true) fail("INVALID_STATE", "Two-factor authentication isn't on for this account.");
    await ctx.db.patch("users", user._id, {
      twoFactorEnabled: false,
      twoFactorSecretEnc: undefined,
      twoFactorPendingSecretEnc: undefined,
      twoFactorRecoveryHashes: undefined,
      twoFactorLastTimeStep: undefined,
    });
    await writeAudit(ctx, { actorId: admin._id, actorRole: "admin", action: "user.reset_2fa", targetTable: "users", targetId: user._id, subjectUserId: user._id });
    await notify(ctx, user._id, {
      kind: "security",
      title: "Two-factor authentication was turned off",
      body: "Support reset two-factor authentication on your account. Turn it back on in Settings → Security.",
      href: "/dashboard/settings/security",
      email: { template: "security.2fa_disabled", category: "critical", props: {} },
    });
    return null;
  },
});

/** D51: only empty accounts can become admins (admins hold no balances); the admin must type the email. */
export const promoteToAdmin = mutation({
  args: { userId: v.id("users"), confirmEmail: v.string() },
  returns: v.null(),
  handler: async (ctx, args) => {
    const admin = await requireAdmin(ctx);
    const user = await loadTarget(ctx, args.userId);
    if (user.role === "admin") fail("INVALID_STATE", "This user is already an admin.");
    if (user.status === "suspended") fail("INVALID_STATE", "Unsuspend the account first.");
    if (args.confirmEmail.trim().toLowerCase() !== (user.email ?? "").toLowerCase()) {
      fail("VALIDATION", "The email you typed doesn't match this user.");
    }
    const b = await getBalanceRow(ctx, user._id);
    if (b && b.availableCents + b.earningsCents + b.investedCents + b.pendingWithdrawalCents > 0) {
      fail("INVALID_STATE", "This account still holds funds. Admin accounts can't hold balances.");
    }
    await ctx.db.patch("users", user._id, { role: "admin" });
    await writeAudit(ctx, {
      actorId: admin._id,
      actorRole: "admin",
      action: "user.promote_admin",
      targetTable: "users",
      targetId: user._id,
      subjectUserId: user._id,
      before: { role: user.role ?? "user" },
      after: { role: "admin" },
    });
    return null;
  },
});

export const updateProfile = mutation({
  args: { userId: v.id("users"), firstName: v.string(), lastName: v.string(), phone: v.string(), country: v.string() },
  returns: v.null(),
  handler: async (ctx, args) => {
    const admin = await requireAdmin(ctx);
    const user = await loadTarget(ctx, args.userId);
    const firstName = args.firstName.trim();
    const lastName = args.lastName.trim();
    const phone = args.phone.trim();
    const country = args.country.trim().toUpperCase();
    if (firstName.length < 1 || firstName.length > 60 || lastName.length < 1 || lastName.length > 60) {
      fail("VALIDATION", "First and last name are required (up to 60 characters).");
    }
    if (phone && !/^\+?[0-9 ()-]{6,20}$/.test(phone)) fail("VALIDATION", "Enter a valid phone number.");
    if (country && !/^[A-Z]{2}$/.test(country)) fail("VALIDATION", "Choose a country.");
    const before = { firstName: user.firstName, lastName: user.lastName, phone: user.phone, country: user.country };
    const after = { firstName, lastName, phone: phone || undefined, country: country || undefined };
    await ctx.db.patch("users", user._id, {
      ...after,
      name: `${firstName} ${lastName}`,
      searchText: buildSearchText({ firstName, lastName, email: user.email, publicRef: user.publicRef }),
    });
    await writeAudit(ctx, { actorId: admin._id, actorRole: "admin", action: "user.update_profile", targetTable: "users", targetId: user._id, subjectUserId: user._id, before, after });
    return null;
  },
});
