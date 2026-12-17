import { paginationOptsValidator } from "convex/server";
import { v } from "convex/values";
import type { Doc } from "./_generated/dataModel";
import { internalMutation, internalQuery, mutation, query } from "./_generated/server";
import { writeAudit } from "./lib/audit";
import { assertNotMaintenance, requireApprovedUser } from "./lib/auth";
import { fail } from "./lib/errors";
import { isNetworkKey, isValidAddress, NETWORKS } from "./lib/explorers";
import { displayName } from "./lib/labels";
import { getBalanceRow, postLedgerEntry, splitEarningsFirst, withdrawableCents } from "./lib/ledger";
import { assertCents } from "./lib/money";
import { notify, notifyAdmins } from "./lib/notify";
import { enforceLimit } from "./lib/rateLimit";
import { nextRef } from "./lib/refs";
import { getSettings } from "./lib/settings";
import { vWithdrawalStatus } from "./lib/validators";

// docs/04 §7 — pending → completed | rejected (funds to available) | cancelled (funds to available).
const MAX_PENDING = 3;

export const vUserWithdrawal = v.object({
  id: v.id("withdrawals"),
  ref: v.string(),
  coin: v.string(),
  network: v.string(),
  networkKey: v.string(),
  destinationAddress: v.string(),
  amountCents: v.number(),
  feeCents: v.number(),
  netCents: v.number(),
  status: vWithdrawalStatus,
  payoutTxHash: v.optional(v.string()),
  rejectionReason: v.optional(v.string()),
  processedAt: v.optional(v.number()),
  createdAt: v.number(),
});

export function userWithdrawal(w: Doc<"withdrawals">) {
  return {
    id: w._id,
    ref: w.ref,
    coin: w.coin,
    network: w.network,
    networkKey: w.networkKey,
    destinationAddress: w.destinationAddress,
    amountCents: w.amountCents,
    feeCents: w.feeCents,
    netCents: w.netCents,
    status: w.status,
    payoutTxHash: w.payoutTxHash,
    rejectionReason: w.rejectionReason,
    processedAt: w.processedAt,
    createdAt: w.createdAt,
  };
}

/** Everything the withdraw page needs (docs/04 §7 withdrawals.quote). Fee maths is done client-side from these. */
export const quote = query({
  args: {},
  returns: v.object({
    wallets: v.array(
      v.object({ id: v.id("wallets"), coin: v.string(), network: v.string(), networkKey: v.string(), minWithdrawalCents: v.number(), feeCents: v.number() }),
    ),
    withdrawableCents: v.number(),
    lockedCents: v.number(),
    nextReleaseAt: v.optional(v.number()),
    pendingCents: v.number(),
    requires2fa: v.boolean(),
    twoFactorSetupRequired: v.boolean(),
  }),
  handler: async (ctx) => {
    const user = await requireApprovedUser(ctx);
    const settings = await getSettings(ctx);
    const balance = await getBalanceRow(ctx, user._id);
    const wallets = (await ctx.db.query("wallets").withIndex("by_active", (q) => q.eq("isActive", true)).take(100))
      .concat(await ctx.db.query("wallets").withIndex("by_active", (q) => q.eq("isActive", false)).take(100))
      .filter((w) => w.withdrawalsEnabled && w.deletedAt === undefined);
    // One option per coin+network (several company wallets can share one).
    const seen = new Set<string>();
    const options = [];
    for (const w of wallets.sort((a, b) => a.sortOrder - b.sortOrder)) {
      const key = `${w.coin}:${w.networkKey}`;
      if (seen.has(key)) continue;
      seen.add(key);
      options.push({ id: w._id, coin: w.coin, network: w.network, networkKey: w.networkKey, minWithdrawalCents: w.minWithdrawalCents, feeCents: w.withdrawalFeeCents });
    }
    const active = await ctx.db.query("investments").withIndex("by_user_status", (q) => q.eq("userId", user._id).eq("status", "active")).take(500);
    const nextRelease = active.reduce<number | undefined>((m, i) => (m === undefined || i.endAt < m ? i.endAt : m), undefined);
    const has2fa = user.twoFactorEnabled === true;
    return {
      wallets: options,
      withdrawableCents: balance ? withdrawableCents(balance) : 0,
      lockedCents: balance?.investedCents ?? 0,
      nextReleaseAt: nextRelease,
      pendingCents: balance?.pendingWithdrawalCents ?? 0,
      requires2fa: has2fa || settings.requireTwoFactorForWithdrawals,
      twoFactorSetupRequired: settings.requireTwoFactorForWithdrawals && !has2fa,
    };
  },
});

/** For the node action: does this caller need a TOTP code, and the material to check it. */
export const requestActor = internalQuery({
  args: {},
  returns: v.object({ requires2fa: v.boolean(), setupRequired: v.boolean(), secretEnc: v.optional(v.string()), lastTimeStep: v.optional(v.number()) }),
  handler: async (ctx) => {
    const user = await requireApprovedUser(ctx);
    const settings = await getSettings(ctx);
    const has2fa = user.twoFactorEnabled === true;
    return {
      requires2fa: has2fa || settings.requireTwoFactorForWithdrawals,
      setupRequired: settings.requireTwoFactorForWithdrawals && !has2fa,
      secretEnc: user.twoFactorSecretEnc,
      lastTimeStep: user.twoFactorLastTimeStep,
    };
  },
});

/**
 * The money side of withdrawals.request (called only by withdrawalsNode.request after any TOTP check).
 * Re-runs every guard; refuses unless 2FA was verified whenever it is required.
 */
export const requestInternal = internalMutation({
  args: {
    walletId: v.id("wallets"),
    destinationAddress: v.string(),
    amountCents: v.number(),
    twoFactorVerified: v.boolean(),
    timeStep: v.optional(v.number()),
  },
  returns: v.object({ withdrawalId: v.id("withdrawals"), ref: v.string() }),
  handler: async (ctx, args) => {
    const user = await requireApprovedUser(ctx);
    await assertNotMaintenance(ctx);
    const settings = await getSettings(ctx);
    const has2fa = user.twoFactorEnabled === true;
    if (settings.requireTwoFactorForWithdrawals && !has2fa) {
      fail("TWO_FACTOR_SETUP_REQUIRED", "Set up two-factor authentication before withdrawing.");
    }
    if ((has2fa || settings.requireTwoFactorForWithdrawals) && !args.twoFactorVerified) {
      fail("TWO_FACTOR_INVALID", "Enter the 6-digit code from your authenticator app.");
    }

    const wallet = await ctx.db.get("wallets", args.walletId);
    if (wallet === null || !wallet.withdrawalsEnabled || wallet.deletedAt !== undefined) {
      fail("VALIDATION", "Withdrawals in that coin aren't available right now. Choose another.");
    }
    const address = args.destinationAddress.trim();
    if (!isNetworkKey(wallet.networkKey) || !isValidAddress(wallet.networkKey, address)) {
      fail("INVALID_ADDRESS", `That isn't a valid ${isNetworkKey(wallet.networkKey) ? NETWORKS[wallet.networkKey].label : wallet.network} address.`);
    }
    assertCents(args.amountCents, { min: 1, label: "Amount" });
    if (args.amountCents < wallet.minWithdrawalCents) {
      fail("BELOW_MINIMUM", `The minimum withdrawal for ${wallet.coin} is $${(wallet.minWithdrawalCents / 100).toFixed(2)}.`);
    }
    if (args.amountCents <= wallet.withdrawalFeeCents) fail("BELOW_MINIMUM", "The amount must be more than the withdrawal fee.");

    const pending = await ctx.db
      .query("withdrawals")
      .withIndex("by_user_status", (q) => q.eq("userId", user._id).eq("status", "pending"))
      .take(MAX_PENDING);
    if (pending.length >= MAX_PENDING) fail("RATE_LIMITED", `You already have ${MAX_PENDING} withdrawals awaiting payout.`);
    await enforceLimit(ctx, "withdrawalRequest", user._id);

    const balance = await getBalanceRow(ctx, user._id);
    if (balance === null) fail("INSUFFICIENT_FUNDS", "You don't have any withdrawable funds.");
    const split = splitEarningsFirst(args.amountCents, balance); // throws INSUFFICIENT_FUNDS

    const ref = await nextRef(ctx, "WDR");
    const now = Date.now();
    const netCents = args.amountCents - wallet.withdrawalFeeCents;
    const withdrawalId = await ctx.db.insert("withdrawals", {
      userId: user._id,
      ref,
      walletId: wallet._id,
      coin: wallet.coin,
      network: wallet.network,
      networkKey: wallet.networkKey,
      destinationAddress: address,
      amountCents: args.amountCents,
      feeCents: wallet.withdrawalFeeCents,
      netCents,
      fromEarningsCents: split.fromEarnings,
      fromAvailableCents: split.fromAvailable,
      status: "pending",
      createdAt: now,
    });
    await postLedgerEntry(ctx, {
      userId: user._id,
      type: "withdrawal_hold",
      ref,
      description: `Withdrawal requested · ${wallet.coin} (${wallet.network})`,
      dEarnings: -split.fromEarnings,
      dAvailable: -split.fromAvailable,
      dPendingWithdrawal: args.amountCents,
      links: { withdrawalId },
    });
    if (args.timeStep !== undefined) await ctx.db.patch("users", user._id, { twoFactorLastTimeStep: args.timeStep });

    await writeAudit(ctx, {
      actorId: user._id,
      actorRole: "user",
      action: "withdrawal.request",
      targetTable: "withdrawals",
      targetId: withdrawalId,
      subjectUserId: user._id,
      after: { ref, amountCents: args.amountCents, feeCents: wallet.withdrawalFeeCents, netCents, split, coin: wallet.coin, network: wallet.network, twoFactorVerified: args.twoFactorVerified },
    });
    const props = { ref, withdrawalId, coin: wallet.coin, network: wallet.network, amountCents: args.amountCents, feeCents: wallet.withdrawalFeeCents, netCents, address };
    await notify(ctx, user._id, {
      kind: "withdrawal.requested",
      title: `Withdrawal ${ref} requested`,
      body: `$${(args.amountCents / 100).toFixed(2)} is on hold while our team sends your ${wallet.coin}.`,
      href: `/dashboard/withdrawals/${withdrawalId}`,
      email: { template: "withdrawal.requested", props, category: "critical" },
    });
    await notifyAdmins(ctx, "admin.withdrawal_new", {
      title: `New withdrawal ${ref}`,
      intro: "A withdrawal is waiting to be sent from the company wallet.",
      rows: [
        ["User", `${displayName(user)} · ${user.publicRef ?? ""}`],
        ["Net to send", `$${(netCents / 100).toFixed(2)} in ${wallet.coin} (${wallet.network})`],
      ],
      path: `/admin/withdrawals/${withdrawalId}`,
      cta: "Open withdrawal",
    });
    return { withdrawalId, ref };
  },
});

export const cancel = mutation({
  args: { withdrawalId: v.id("withdrawals") },
  returns: v.null(),
  handler: async (ctx, args) => {
    const user = await requireApprovedUser(ctx);
    const w = await ctx.db.get("withdrawals", args.withdrawalId);
    if (w === null || w.userId !== user._id) fail("NOT_FOUND", "Withdrawal not found.");
    if (w.status !== "pending") fail("INVALID_STATE", `This withdrawal is already ${w.status}.`);
    await ctx.db.patch("withdrawals", w._id, { status: "cancelled", processedAt: Date.now() });
    await postLedgerEntry(ctx, {
      userId: user._id,
      type: "withdrawal_release",
      ref: w.ref,
      description: `Withdrawal cancelled · ${w.coin} (${w.network})`,
      dPendingWithdrawal: -w.amountCents,
      dAvailable: w.amountCents,
      links: { withdrawalId: w._id },
    });
    await writeAudit(ctx, {
      actorId: user._id,
      actorRole: "user",
      action: "withdrawal.cancel",
      targetTable: "withdrawals",
      targetId: w._id,
      subjectUserId: user._id,
      before: { status: "pending" },
      after: { status: "cancelled" },
    });
    await notify(ctx, user._id, {
      kind: "withdrawal.cancelled",
      title: `Withdrawal ${w.ref} cancelled`,
      body: `$${(w.amountCents / 100).toFixed(2)} was returned to your available balance.`,
      href: `/dashboard/withdrawals/${w._id}`,
      email: { template: "withdrawal.cancelled", props: { ref: w.ref, withdrawalId: w._id, coin: w.coin, network: w.network, amountCents: w.amountCents, feeCents: w.feeCents, netCents: w.netCents, address: w.destinationAddress }, category: "critical" },
    });
    return null;
  },
});

export const get = query({
  args: { withdrawalId: v.id("withdrawals") },
  returns: v.union(v.null(), vUserWithdrawal),
  handler: async (ctx, args) => {
    const user = await requireApprovedUser(ctx);
    const w = await ctx.db.get("withdrawals", args.withdrawalId);
    return w && w.userId === user._id ? userWithdrawal(w) : null;
  },
});

export const recent = query({
  args: { limit: v.optional(v.number()) },
  returns: v.array(vUserWithdrawal),
  handler: async (ctx, args) => {
    const user = await requireApprovedUser(ctx);
    const rows = await ctx.db
      .query("withdrawals")
      .withIndex("by_user_time", (q) => q.eq("userId", user._id))
      .order("desc")
      .take(Math.min(Math.max(args.limit ?? 5, 1), 20));
    return rows.map(userWithdrawal);
  },
});

export const mine = query({
  args: { paginationOpts: paginationOptsValidator },
  handler: async (ctx, args) => {
    const user = await requireApprovedUser(ctx);
    const page = await ctx.db.query("withdrawals").withIndex("by_user_time", (q) => q.eq("userId", user._id)).order("desc").paginate(args.paginationOpts);
    return { ...page, page: page.page.map(userWithdrawal) };
  },
});
