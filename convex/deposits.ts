import { paginationOptsValidator } from "convex/server";
import { v } from "convex/values";
import type { Doc } from "./_generated/dataModel";
import { mutation, query } from "./_generated/server";
import { writeAudit } from "./lib/audit";
import { assertNotMaintenance, requireApprovedUser } from "./lib/auth";
import { fail } from "./lib/errors";
import { isValidTxHash, NETWORKS, normaliseTxHash, isNetworkKey } from "./lib/explorers";
import { claimUpload } from "./lib/files";
import { displayName } from "./lib/labels";
import { assertCents, MAX_SINGLE_AMOUNT_CENTS } from "./lib/money";
import { notify, notifyAdmins } from "./lib/notify";
import { enforceLimit } from "./lib/rateLimit";
import { nextRef } from "./lib/refs";
import { getSettings } from "./lib/settings";
import { vDepositStatus } from "./lib/validators";

// docs/04 §6 — deposit state machine: pending → deposited | rejected | cancelled.
const MAX_PENDING = 5;

export const vUserDeposit = v.object({
  id: v.id("deposits"),
  ref: v.string(),
  coin: v.string(),
  network: v.string(),
  networkKey: v.string(),
  walletAddress: v.string(),
  claimedCents: v.number(),
  creditedCents: v.optional(v.number()),
  txHash: v.string(),
  screenshotId: v.optional(v.id("_storage")),
  status: vDepositStatus,
  rejectionReason: v.optional(v.string()),
  reviewedAt: v.optional(v.number()),
  createdAt: v.number(),
});

/** User-facing shape: no adminNote, no reviewer id. */
export function userDeposit(d: Doc<"deposits">) {
  return {
    id: d._id,
    ref: d.ref,
    coin: d.coin,
    network: d.network,
    networkKey: d.networkKey,
    walletAddress: d.walletAddress,
    claimedCents: d.claimedCents,
    creditedCents: d.creditedCents,
    txHash: d.txHash,
    screenshotId: d.screenshotId,
    status: d.status,
    rejectionReason: d.rejectionReason,
    reviewedAt: d.reviewedAt,
    createdAt: d.createdAt,
  };
}

export const create = mutation({
  args: {
    walletId: v.id("wallets"),
    claimedCents: v.number(),
    txHash: v.string(),
    screenshotId: v.optional(v.id("_storage")),
  },
  returns: v.object({ depositId: v.id("deposits"), ref: v.string() }),
  handler: async (ctx, args) => {
    const user = await requireApprovedUser(ctx);
    await assertNotMaintenance(ctx);

    const wallet = await ctx.db.get("wallets", args.walletId);
    if (wallet === null || !wallet.isActive || wallet.deletedAt !== undefined) {
      fail("VALIDATION", "That deposit wallet is no longer available. Please choose another.");
    }
    assertCents(args.claimedCents, { min: 1, label: "Amount" });
    if (args.claimedCents < wallet.minDepositCents) {
      fail("BELOW_MINIMUM", `The minimum deposit for ${wallet.coin} on ${wallet.network} is $${(wallet.minDepositCents / 100).toFixed(2)}.`);
    }
    if (args.claimedCents > MAX_SINGLE_AMOUNT_CENTS) fail("ABOVE_MAXIMUM", "That amount is above the single-deposit limit. Contact support.");

    // Hash: strict format for the wallet's network (docs/10 §6), then platform-wide uniqueness (D11).
    if (!isNetworkKey(wallet.networkKey)) fail("VALIDATION", "This wallet's network isn't supported.");
    const txHash = normaliseTxHash(wallet.networkKey, args.txHash);
    if (!isValidTxHash(wallet.networkKey, txHash)) {
      fail("VALIDATION", `That doesn't look like a ${NETWORKS[wallet.networkKey].label} transaction hash. Copy it again from your wallet or exchange.`);
    }
    const txHashKey = `${wallet.networkKey}:${txHash.toLowerCase()}`;
    const reuses = await ctx.db.query("deposits").withIndex("by_txHashKey", (q) => q.eq("txHashKey", txHashKey)).take(20);
    if (reuses.some((d) => d.status !== "cancelled" || d.userId !== user._id)) {
      fail("TX_HASH_USED", "This transaction hash has already been submitted. Each hash can only be used once.");
    }

    const pending = await ctx.db
      .query("deposits")
      .withIndex("by_user_status", (q) => q.eq("userId", user._id).eq("status", "pending"))
      .take(MAX_PENDING);
    if (pending.length >= MAX_PENDING) {
      fail("RATE_LIMITED", `You already have ${MAX_PENDING} deposits awaiting review. Please wait for them to be confirmed.`);
    }
    await enforceLimit(ctx, "depositCreate", user._id);

    const ref = await nextRef(ctx, "DEP");
    const now = Date.now();
    const depositId = await ctx.db.insert("deposits", {
      userId: user._id,
      ref,
      walletId: wallet._id,
      coin: wallet.coin,
      network: wallet.network,
      networkKey: wallet.networkKey,
      walletAddress: wallet.address,
      claimedCents: args.claimedCents,
      txHash,
      txHashKey,
      screenshotId: args.screenshotId,
      status: "pending",
      createdAt: now,
    });
    if (args.screenshotId) {
      await claimUpload(ctx, { storageId: args.screenshotId, ownerId: user._id, purpose: "deposit", target: `deposits:${depositId}`, label: "Payment screenshot" });
    }

    await writeAudit(ctx, {
      actorId: user._id,
      actorRole: "user",
      action: "deposit.submit",
      targetTable: "deposits",
      targetId: depositId,
      subjectUserId: user._id,
      after: { ref, claimedCents: args.claimedCents, coin: wallet.coin, network: wallet.network, txHash },
    });
    const settings = await getSettings(ctx);
    const emailProps = {
      ref,
      depositId,
      coin: wallet.coin,
      network: wallet.network,
      claimedCents: args.claimedCents,
      txHash,
      reviewHours: settings.depositReviewHours,
    };
    await notify(ctx, user._id, {
      kind: "deposit.received",
      title: `Deposit ${ref} received`,
      body: `We're confirming your ${wallet.coin} deposit. It shows as Pending until an admin approves it.`,
      href: `/dashboard/deposits/${depositId}`,
      email: { template: "deposit.received", props: emailProps, category: "critical" },
    });
    await notifyAdmins(ctx, "admin.deposit_new", {
      title: `New deposit ${ref}`,
      intro: "A deposit is waiting for confirmation. Check the hash on the block explorer before approving.",
      rows: [
        ["User", `${displayName(user)} · ${user.publicRef ?? ""}`],
        ["Amount (claimed)", `$${(args.claimedCents / 100).toFixed(2)}`],
        ["Coin & network", `${wallet.coin} · ${wallet.network}`],
      ],
      path: `/admin/deposits/${depositId}`,
      cta: "Review deposit",
    });
    return { depositId, ref };
  },
});

export const cancel = mutation({
  args: { depositId: v.id("deposits") },
  returns: v.null(),
  handler: async (ctx, args) => {
    const user = await requireApprovedUser(ctx);
    const d = await ctx.db.get("deposits", args.depositId);
    if (d === null || d.userId !== user._id) fail("NOT_FOUND", "Deposit not found.");
    if (d.status !== "pending") fail("INVALID_STATE", `This deposit is already ${d.status}.`);
    await ctx.db.patch("deposits", d._id, { status: "cancelled" });
    await writeAudit(ctx, {
      actorId: user._id,
      actorRole: "user",
      action: "deposit.cancel",
      targetTable: "deposits",
      targetId: d._id,
      subjectUserId: user._id,
      before: { status: "pending" },
      after: { status: "cancelled" },
    });
    return null;
  },
});

export const get = query({
  args: { depositId: v.id("deposits") },
  returns: v.union(v.null(), v.object({ deposit: vUserDeposit, reviewHours: v.number() })),
  handler: async (ctx, args) => {
    const user = await requireApprovedUser(ctx);
    const d = await ctx.db.get("deposits", args.depositId);
    if (d === null || d.userId !== user._id) return null; // NOT_FOUND semantics: don't leak existence
    const settings = await getSettings(ctx);
    return { deposit: userDeposit(d), reviewHours: settings.depositReviewHours };
  },
});

export const recent = query({
  args: { limit: v.optional(v.number()) },
  returns: v.array(vUserDeposit),
  handler: async (ctx, args) => {
    const user = await requireApprovedUser(ctx);
    const rows = await ctx.db
      .query("deposits")
      .withIndex("by_user_time", (q) => q.eq("userId", user._id))
      .order("desc")
      .take(Math.min(Math.max(args.limit ?? 5, 1), 20));
    return rows.map(userDeposit);
  },
});

export const mine = query({
  args: { paginationOpts: paginationOptsValidator },
  handler: async (ctx, args) => {
    const user = await requireApprovedUser(ctx);
    const page = await ctx.db
      .query("deposits")
      .withIndex("by_user_time", (q) => q.eq("userId", user._id))
      .order("desc")
      .paginate(args.paginationOpts);
    return { ...page, page: page.page.map(userDeposit) };
  },
});
