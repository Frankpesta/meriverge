import { paginationOptsValidator } from "convex/server";
import { v } from "convex/values";
import type { Doc, Id } from "../_generated/dataModel";
import { mutation, query, type QueryCtx } from "../_generated/server";
import { writeAudit } from "../lib/audit";
import { requireAdmin } from "../lib/auth";
import { fail } from "../lib/errors";
import { displayName, initials } from "../lib/labels";
import { postLedgerEntry } from "../lib/ledger";
import { assertCents, MAX_SINGLE_AMOUNT_CENTS } from "../lib/money";
import { notify } from "../lib/notify";
import { maybeRewardReferral } from "../lib/referrals";
import { vDepositStatus, vWithdrawalStatus } from "../lib/validators";
import { getBalanceRow } from "../lib/ledger";
import { isValidTxHash, normaliseTxHash } from "../lib/explorers";

// docs/04 §6–7, docs/06 §6–7 — admin side of deposits and withdrawals.

const vUser = v.object({
  id: v.id("users"),
  name: v.string(),
  initials: v.string(),
  email: v.string(),
  publicRef: v.string(),
  status: v.union(v.literal("active"), v.literal("suspended")),
  joinedAt: v.number(),
});
const userCard = (u: Doc<"users">) => ({
  id: u._id,
  name: displayName(u),
  initials: initials(u),
  email: u.email ?? "",
  publicRef: u.publicRef ?? "",
  status: u.status ?? ("active" as const),
  joinedAt: u._creationTime,
});

const vAdminDeposit = v.object({
  id: v.id("deposits"),
  ref: v.string(),
  status: vDepositStatus,
  coin: v.string(),
  network: v.string(),
  networkKey: v.string(),
  walletId: v.id("wallets"),
  walletAddress: v.string(),
  claimedCents: v.number(),
  creditedCents: v.optional(v.number()),
  txHash: v.string(),
  screenshot: v.optional(v.object({ storageId: v.id("_storage"), contentType: v.string() })),
  rejectionReason: v.optional(v.string()),
  adminNote: v.optional(v.string()),
  reviewedBy: v.optional(v.string()),
  reviewedAt: v.optional(v.number()),
  createdAt: v.number(),
  user: vUser,
});

async function adminDeposit(ctx: QueryCtx, d: Doc<"deposits">) {
  const user = await ctx.db.get("users", d.userId);
  if (user === null) throw new Error("deposit without user");
  const reviewer = d.reviewedBy ? await ctx.db.get("users", d.reviewedBy) : null;
  const meta = d.screenshotId ? await ctx.db.system.get("_storage", d.screenshotId) : null;
  return {
    id: d._id,
    ref: d.ref,
    status: d.status,
    coin: d.coin,
    network: d.network,
    networkKey: d.networkKey,
    walletId: d.walletId,
    walletAddress: d.walletAddress,
    claimedCents: d.claimedCents,
    creditedCents: d.creditedCents,
    txHash: d.txHash,
    screenshot: d.screenshotId && meta ? { storageId: d.screenshotId, contentType: meta.contentType ?? "image/jpeg" } : undefined,
    rejectionReason: d.rejectionReason,
    adminNote: d.adminNote,
    reviewedBy: reviewer ? displayName(reviewer) : undefined,
    reviewedAt: d.reviewedAt,
    createdAt: d.createdAt,
    user: userCard(user),
  };
}

/** Tab badges: pending counts and pending totals (bounded). */
export const counts = query({
  args: {},
  returns: v.object({ deposits: v.number(), depositsCents: v.number(), withdrawals: v.number(), withdrawalsCents: v.number() }),
  handler: async (ctx) => {
    await requireAdmin(ctx);
    const deps = await ctx.db.query("deposits").withIndex("by_status_time", (q) => q.eq("status", "pending")).take(1000);
    const wds = await ctx.db.query("withdrawals").withIndex("by_status_time", (q) => q.eq("status", "pending")).take(1000);
    return {
      deposits: deps.length,
      depositsCents: deps.reduce((s, d) => s + d.claimedCents, 0),
      withdrawals: wds.length,
      withdrawalsCents: wds.reduce((s, w) => s + w.amountCents, 0),
    };
  },
});

/** Queue by status; pending oldest first. `search` matches a DEP- ref or a user's email exactly. */
export const listDeposits = query({
  args: { status: vDepositStatus, search: v.optional(v.string()), paginationOpts: paginationOptsValidator },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    const term = args.search?.trim();
    if (term) {
      let rows: Doc<"deposits">[] = [];
      if (/^DEP-\d+$/i.test(term)) {
        rows = await ctx.db.query("deposits").withIndex("by_ref", (q) => q.eq("ref", term.toUpperCase())).take(5);
      } else if (term.includes("@")) {
        const u = await ctx.db.query("users").withIndex("email", (q) => q.eq("email", term.toLowerCase())).unique();
        rows = u ? await ctx.db.query("deposits").withIndex("by_user_time", (q) => q.eq("userId", u._id)).order("desc").take(50) : [];
      }
      return { page: await Promise.all(rows.map((d) => adminDeposit(ctx, d))), isDone: true, continueCursor: "" };
    }
    const result = await ctx.db
      .query("deposits")
      .withIndex("by_status_time", (q) => q.eq("status", args.status))
      .order(args.status === "pending" ? "asc" : "desc")
      .paginate(args.paginationOpts);
    return { ...result, page: await Promise.all(result.page.map((d) => adminDeposit(ctx, d))) };
  },
});

export const getDeposit = query({
  args: { depositId: v.id("deposits") },
  returns: v.union(
    v.null(),
    v.object({
      deposit: vAdminDeposit,
      hints: v.object({ accountAgeDays: v.number(), priorDeposited: v.number(), referredBy: v.optional(v.string()) }),
      ledger: v.array(v.object({ id: v.id("ledgerEntries"), type: v.string(), description: v.string(), dAvailable: v.number(), createdAt: v.number() })),
    }),
  ),
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    const d = await ctx.db.get("deposits", args.depositId);
    if (d === null) return null;
    const deposit = await adminDeposit(ctx, d);
    const user = await ctx.db.get("users", d.userId);
    const prior = await ctx.db
      .query("deposits")
      .withIndex("by_user_status", (q) => q.eq("userId", d.userId).eq("status", "deposited"))
      .take(100);
    const referrer = user?.referredBy ? await ctx.db.get("users", user.referredBy) : null;
    const ledger = await ctx.db.query("ledgerEntries").withIndex("by_ref", (q) => q.eq("ref", d.ref)).take(10);
    return {
      deposit,
      hints: {
        accountAgeDays: Math.floor((d.createdAt - (user?._creationTime ?? d.createdAt)) / 86_400_000),
        priorDeposited: prior.filter((p) => p._id !== d._id).length,
        referredBy: referrer ? `${displayName(referrer)} · ${referrer.publicRef ?? ""}` : undefined,
      },
      ledger: ledger.map((e) => ({ id: e._id, type: e.type, description: e.description, dAvailable: e.dAvailable, createdAt: e.createdAt })),
    };
  },
});

async function loadPending(ctx: QueryCtx, depositId: Id<"deposits">) {
  const d = await ctx.db.get("deposits", depositId);
  if (d === null) fail("NOT_FOUND", "Deposit not found.");
  if (d.status !== "pending") fail("INVALID_STATE", `This deposit was already ${d.status}.`);
  const user = await ctx.db.get("users", d.userId);
  if (user === null) fail("NOT_FOUND", "User not found.");
  return { d, user };
}

export const approveDeposit = mutation({
  args: { depositId: v.id("deposits"), creditedCents: v.number(), confirmed: v.boolean(), adminNote: v.optional(v.string()) },
  returns: v.object({ ledgerRef: v.string(), referralCents: v.number() }),
  handler: async (ctx, args) => {
    const admin = await requireAdmin(ctx);
    if (args.confirmed !== true) fail("VALIDATION", "Confirm the funds arrived in the company wallet before approving.");
    assertCents(args.creditedCents, { min: 1, label: "Amount to credit" });
    if (args.creditedCents > MAX_SINGLE_AMOUNT_CENTS) fail("ABOVE_MAXIMUM", "That amount is above the single-deposit limit.");
    const { d, user } = await loadPending(ctx, args.depositId);
    const now = Date.now();
    const adminNote = args.adminNote?.trim() || d.adminNote;

    await ctx.db.patch("deposits", d._id, { status: "deposited", creditedCents: args.creditedCents, reviewedBy: admin._id, reviewedAt: now, adminNote });
    const entry = await postLedgerEntry(ctx, {
      userId: user._id,
      type: "deposit",
      ref: d.ref,
      description: `Deposit · ${d.coin} (${d.network})`,
      dAvailable: args.creditedCents,
      lifetime: { deposited: args.creditedCents },
      links: { depositId: d._id },
      createdBy: admin._id,
    });
    const reward = await maybeRewardReferral(ctx, user, { ...d, status: "deposited" }, args.creditedCents);

    await writeAudit(ctx, {
      actorId: admin._id,
      actorRole: "admin",
      action: "deposit.approve",
      targetTable: "deposits",
      targetId: d._id,
      subjectUserId: user._id,
      before: { status: "pending", claimedCents: d.claimedCents },
      after: { status: "deposited", creditedCents: args.creditedCents, balanceAfter: entry.after },
      meta: { differsFromClaim: args.creditedCents !== d.claimedCents, referralCents: reward?.amountCents ?? 0 },
    });
    await notify(ctx, user._id, {
      kind: "deposit.approved",
      title: `Deposit ${d.ref} approved`,
      body: `$${(args.creditedCents / 100).toFixed(2)} has been credited to your available balance.`,
      href: `/dashboard/deposits/${d._id}`,
      email: {
        template: "deposit.approved",
        props: {
          ref: d.ref,
          depositId: d._id,
          coin: d.coin,
          network: d.network,
          claimedCents: d.claimedCents,
          creditedCents: args.creditedCents,
          availableCents: entry.after.available,
          txHash: d.txHash,
        },
        category: "critical",
      },
    });
    return { ledgerRef: entry.ref, referralCents: reward?.amountCents ?? 0 };
  },
});

export const rejectDeposit = mutation({
  args: { depositId: v.id("deposits"), reason: v.string() },
  returns: v.null(),
  handler: async (ctx, args) => {
    const admin = await requireAdmin(ctx);
    const reason = args.reason.trim();
    if (reason.length < 10) fail("VALIDATION", "Give the user a reason of at least 10 characters.");
    if (reason.length > 1000) fail("VALIDATION", "Keep the reason under 1,000 characters.");
    const { d, user } = await loadPending(ctx, args.depositId);
    await ctx.db.patch("deposits", d._id, { status: "rejected", rejectionReason: reason, reviewedBy: admin._id, reviewedAt: Date.now() });
    await writeAudit(ctx, {
      actorId: admin._id,
      actorRole: "admin",
      action: "deposit.reject",
      targetTable: "deposits",
      targetId: d._id,
      subjectUserId: user._id,
      reason,
      before: { status: "pending" },
      after: { status: "rejected" },
    });
    await notify(ctx, user._id, {
      kind: "deposit.rejected",
      title: `Deposit ${d.ref} not approved`,
      body: reason,
      href: `/dashboard/deposits/${d._id}`,
      email: {
        template: "deposit.rejected",
        props: { ref: d.ref, depositId: d._id, coin: d.coin, network: d.network, claimedCents: d.claimedCents, txHash: d.txHash, reason },
        category: "critical",
      },
    });
    return null;
  },
});

/** Internal note on a deposit (never shown to the user). */
export const setDepositNote = mutation({
  args: { depositId: v.id("deposits"), note: v.string() },
  returns: v.null(),
  handler: async (ctx, args) => {
    const admin = await requireAdmin(ctx);
    const d = await ctx.db.get("deposits", args.depositId);
    if (d === null) fail("NOT_FOUND", "Deposit not found.");
    const note = args.note.trim().slice(0, 2000) || undefined;
    await ctx.db.patch("deposits", d._id, { adminNote: note });
    await writeAudit(ctx, {
      actorId: admin._id,
      actorRole: "admin",
      action: "deposit.note",
      targetTable: "deposits",
      targetId: d._id,
      subjectUserId: d.userId,
      before: { adminNote: d.adminNote },
      after: { adminNote: note },
    });
    return null;
  },
});

// ── Withdrawals (docs/04 §7, docs/06 §6–7) ────────────────────────────────────────────────────────────

const vAdminWithdrawal = v.object({
  id: v.id("withdrawals"),
  ref: v.string(),
  status: vWithdrawalStatus,
  coin: v.string(),
  network: v.string(),
  networkKey: v.string(),
  destinationAddress: v.string(),
  amountCents: v.number(),
  feeCents: v.number(),
  netCents: v.number(),
  fromEarningsCents: v.number(),
  fromAvailableCents: v.number(),
  payoutTxHash: v.optional(v.string()),
  rejectionReason: v.optional(v.string()),
  adminNote: v.optional(v.string()),
  processedBy: v.optional(v.string()),
  processedAt: v.optional(v.number()),
  createdAt: v.number(),
  user: vUser,
});

async function adminWithdrawal(ctx: QueryCtx, w: Doc<"withdrawals">) {
  const user = await ctx.db.get("users", w.userId);
  if (user === null) throw new Error("withdrawal without user");
  const by = w.processedBy ? await ctx.db.get("users", w.processedBy) : null;
  return {
    id: w._id,
    ref: w.ref,
    status: w.status,
    coin: w.coin,
    network: w.network,
    networkKey: w.networkKey,
    destinationAddress: w.destinationAddress,
    amountCents: w.amountCents,
    feeCents: w.feeCents,
    netCents: w.netCents,
    fromEarningsCents: w.fromEarningsCents,
    fromAvailableCents: w.fromAvailableCents,
    payoutTxHash: w.payoutTxHash,
    rejectionReason: w.rejectionReason,
    adminNote: w.adminNote,
    processedBy: by ? displayName(by) : undefined,
    processedAt: w.processedAt,
    createdAt: w.createdAt,
    user: userCard(user),
  };
}

export const listWithdrawals = query({
  args: { status: vWithdrawalStatus, search: v.optional(v.string()), paginationOpts: paginationOptsValidator },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    const term = args.search?.trim();
    if (term) {
      let rows: Doc<"withdrawals">[] = [];
      if (/^WDR-\d+$/i.test(term)) {
        rows = await ctx.db.query("withdrawals").withIndex("by_ref", (q) => q.eq("ref", term.toUpperCase())).take(5);
      } else if (term.includes("@")) {
        const u = await ctx.db.query("users").withIndex("email", (q) => q.eq("email", term.toLowerCase())).unique();
        rows = u ? await ctx.db.query("withdrawals").withIndex("by_user_time", (q) => q.eq("userId", u._id)).order("desc").take(50) : [];
      }
      return { page: await Promise.all(rows.map((w) => adminWithdrawal(ctx, w))), isDone: true, continueCursor: "" };
    }
    const result = await ctx.db
      .query("withdrawals")
      .withIndex("by_status_time", (q) => q.eq("status", args.status))
      .order(args.status === "pending" ? "asc" : "desc")
      .paginate(args.paginationOpts);
    return { ...result, page: await Promise.all(result.page.map((w) => adminWithdrawal(ctx, w))) };
  },
});

export const getWithdrawal = query({
  args: { withdrawalId: v.id("withdrawals") },
  returns: v.union(
    v.null(),
    v.object({
      withdrawal: vAdminWithdrawal,
      hints: v.object({
        accountAgeDays: v.number(),
        firstToThisAddress: v.boolean(),
        completedBefore: v.number(),
        withdrawableCents: v.number(),
        lifetimeDepositedCents: v.number(),
      }),
      ledger: v.array(v.object({ id: v.id("ledgerEntries"), type: v.string(), description: v.string(), dAvailable: v.number(), dEarnings: v.number(), dPendingWithdrawal: v.number(), createdAt: v.number() })),
    }),
  ),
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    const w = await ctx.db.get("withdrawals", args.withdrawalId);
    if (w === null) return null;
    const user = await ctx.db.get("users", w.userId);
    const history = await ctx.db.query("withdrawals").withIndex("by_user_time", (q) => q.eq("userId", w.userId)).take(500);
    const completed = history.filter((h) => h.status === "completed" && h._id !== w._id);
    const balance = await getBalanceRow(ctx, w.userId);
    const ledger = await ctx.db.query("ledgerEntries").withIndex("by_ref", (q) => q.eq("ref", w.ref)).take(10);
    return {
      withdrawal: await adminWithdrawal(ctx, w),
      hints: {
        accountAgeDays: Math.floor((w.createdAt - (user?._creationTime ?? w.createdAt)) / 86_400_000),
        firstToThisAddress: !completed.some((h) => h.destinationAddress === w.destinationAddress),
        completedBefore: completed.length,
        withdrawableCents: balance ? balance.availableCents + balance.earningsCents : 0,
        lifetimeDepositedCents: balance?.lifetimeDepositedCents ?? 0,
      },
      ledger: ledger.map((e) => ({ id: e._id, type: e.type, description: e.description, dAvailable: e.dAvailable, dEarnings: e.dEarnings, dPendingWithdrawal: e.dPendingWithdrawal, createdAt: e.createdAt })),
    };
  },
});

async function loadPendingWithdrawal(ctx: QueryCtx, withdrawalId: Id<"withdrawals">) {
  const w = await ctx.db.get("withdrawals", withdrawalId);
  if (w === null) fail("NOT_FOUND", "Withdrawal not found.");
  if (w.status !== "pending") fail("INVALID_STATE", `This withdrawal was already ${w.status}.`);
  return w;
}

export const completeWithdrawal = mutation({
  args: { withdrawalId: v.id("withdrawals"), payoutTxHash: v.string(), adminNote: v.optional(v.string()) },
  returns: v.null(),
  handler: async (ctx, args) => {
    const admin = await requireAdmin(ctx);
    const w = await loadPendingWithdrawal(ctx, args.withdrawalId);
    const hash = normaliseTxHash(w.networkKey, args.payoutTxHash);
    if (!isValidTxHash(w.networkKey, hash)) fail("VALIDATION", `That isn't a valid ${w.network} transaction hash.`);
    const now = Date.now();
    await ctx.db.patch("withdrawals", w._id, { status: "completed", payoutTxHash: hash, processedBy: admin._id, processedAt: now, adminNote: args.adminNote?.trim() || w.adminNote });
    const entry = await postLedgerEntry(ctx, {
      userId: w.userId,
      type: "withdrawal_complete",
      ref: w.ref,
      description: `Withdrawal sent · ${w.coin} (${w.network})`,
      dPendingWithdrawal: -w.amountCents,
      lifetime: { withdrawn: w.amountCents },
      links: { withdrawalId: w._id },
      createdBy: admin._id,
    });
    await writeAudit(ctx, {
      actorId: admin._id,
      actorRole: "admin",
      action: "withdrawal.complete",
      targetTable: "withdrawals",
      targetId: w._id,
      subjectUserId: w.userId,
      before: { status: "pending" },
      after: { status: "completed", payoutTxHash: hash, netCents: w.netCents, balanceAfter: entry.after },
    });
    await notify(ctx, w.userId, {
      kind: "withdrawal.completed",
      title: `Withdrawal ${w.ref} sent`,
      body: `${w.coin} worth $${(w.netCents / 100).toFixed(2)} was sent to your wallet.`,
      href: `/dashboard/withdrawals/${w._id}`,
      email: {
        template: "withdrawal.completed",
        props: { ref: w.ref, withdrawalId: w._id, coin: w.coin, network: w.network, networkKey: w.networkKey, amountCents: w.amountCents, feeCents: w.feeCents, netCents: w.netCents, address: w.destinationAddress, txHash: hash },
        category: "critical",
      },
    });
    return null;
  },
});

export const rejectWithdrawal = mutation({
  args: { withdrawalId: v.id("withdrawals"), reason: v.string() },
  returns: v.null(),
  handler: async (ctx, args) => {
    const admin = await requireAdmin(ctx);
    const reason = args.reason.trim();
    if (reason.length < 10) fail("VALIDATION", "Give the user a reason of at least 10 characters.");
    if (reason.length > 1000) fail("VALIDATION", "Keep the reason under 1,000 characters.");
    const w = await loadPendingWithdrawal(ctx, args.withdrawalId);
    await ctx.db.patch("withdrawals", w._id, { status: "rejected", rejectionReason: reason, processedBy: admin._id, processedAt: Date.now() });
    const entry = await postLedgerEntry(ctx, {
      userId: w.userId,
      type: "withdrawal_release",
      ref: w.ref,
      description: `Withdrawal rejected · funds returned`,
      dPendingWithdrawal: -w.amountCents,
      dAvailable: w.amountCents,
      links: { withdrawalId: w._id },
      createdBy: admin._id,
    });
    await writeAudit(ctx, {
      actorId: admin._id,
      actorRole: "admin",
      action: "withdrawal.reject",
      targetTable: "withdrawals",
      targetId: w._id,
      subjectUserId: w.userId,
      reason,
      before: { status: "pending" },
      after: { status: "rejected", balanceAfter: entry.after },
    });
    await notify(ctx, w.userId, {
      kind: "withdrawal.rejected",
      title: `Withdrawal ${w.ref} not sent`,
      body: `${reason} The $${(w.amountCents / 100).toFixed(2)} was returned to your available balance.`,
      href: `/dashboard/withdrawals/${w._id}`,
      email: {
        template: "withdrawal.rejected",
        props: { ref: w.ref, withdrawalId: w._id, coin: w.coin, network: w.network, amountCents: w.amountCents, feeCents: w.feeCents, netCents: w.netCents, address: w.destinationAddress, reason },
        category: "critical",
      },
    });
    return null;
  },
});

export const setWithdrawalNote = mutation({
  args: { withdrawalId: v.id("withdrawals"), note: v.string() },
  returns: v.null(),
  handler: async (ctx, args) => {
    const admin = await requireAdmin(ctx);
    const w = await ctx.db.get("withdrawals", args.withdrawalId);
    if (w === null) fail("NOT_FOUND", "Withdrawal not found.");
    const note = args.note.trim().slice(0, 2000) || undefined;
    await ctx.db.patch("withdrawals", w._id, { adminNote: note });
    await writeAudit(ctx, { actorId: admin._id, actorRole: "admin", action: "withdrawal.note", targetTable: "withdrawals", targetId: w._id, subjectUserId: w.userId, before: { adminNote: w.adminNote }, after: { adminNote: note } });
    return null;
  },
});
