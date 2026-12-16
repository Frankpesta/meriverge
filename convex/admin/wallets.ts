import { v } from "convex/values";
import type { Doc } from "../_generated/dataModel";
import { mutation, query, type QueryCtx } from "../_generated/server";
import { writeAudit } from "../lib/audit";
import { requireAdmin } from "../lib/auth";
import { fail } from "../lib/errors";
import { isNetworkKey, isValidAddress, NETWORKS } from "../lib/explorers";
import { assertCents } from "../lib/money";

// docs/04 §5, docs/06 §13. Company deposit wallets + fees. Soft delete only; deposits keep their snapshot.

const vWallet = v.object({
  id: v.id("wallets"),
  coin: v.string(),
  network: v.string(),
  networkKey: v.string(),
  address: v.string(),
  label: v.optional(v.string()),
  isActive: v.boolean(),
  minDepositCents: v.number(),
  minWithdrawalCents: v.number(),
  withdrawalFeeCents: v.number(),
  withdrawalsEnabled: v.boolean(),
  sortOrder: v.number(),
  depositedCount: v.number(),
  pendingCount: v.number(),
  depositedCents: v.number(),
});

async function shape(ctx: QueryCtx, w: Doc<"wallets">) {
  const deposited = await ctx.db
    .query("deposits")
    .withIndex("by_wallet", (q) => q.eq("walletId", w._id).eq("status", "deposited"))
    .take(1000);
  const pending = await ctx.db
    .query("deposits")
    .withIndex("by_wallet", (q) => q.eq("walletId", w._id).eq("status", "pending"))
    .take(1000);
  return {
    id: w._id,
    coin: w.coin,
    network: w.network,
    networkKey: w.networkKey,
    address: w.address,
    label: w.label,
    isActive: w.isActive,
    minDepositCents: w.minDepositCents,
    minWithdrawalCents: w.minWithdrawalCents,
    withdrawalFeeCents: w.withdrawalFeeCents,
    withdrawalsEnabled: w.withdrawalsEnabled,
    sortOrder: w.sortOrder,
    depositedCount: deposited.length,
    pendingCount: pending.length,
    depositedCents: deposited.reduce((s, d) => s + (d.creditedCents ?? 0), 0),
  };
}

export const list = query({
  args: {},
  returns: v.array(vWallet),
  handler: async (ctx) => {
    await requireAdmin(ctx);
    const all = await ctx.db.query("wallets").take(200);
    const live = all.filter((w) => w.deletedAt === undefined).sort((a, b) => a.sortOrder - b.sortOrder || a.createdAt - b.createdAt);
    return await Promise.all(live.map((w) => shape(ctx, w)));
  },
});

export const get = query({
  args: { walletId: v.id("wallets") },
  returns: v.union(v.null(), vWallet),
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    const w = await ctx.db.get("wallets", args.walletId);
    return w && w.deletedAt === undefined ? await shape(ctx, w) : null;
  },
});

const walletFields = {
  coin: v.string(),
  networkKey: v.string(),
  address: v.string(),
  label: v.optional(v.string()),
  minDepositCents: v.number(),
  minWithdrawalCents: v.number(),
  withdrawalFeeCents: v.number(),
  withdrawalsEnabled: v.boolean(),
  isActive: v.boolean(),
  sortOrder: v.optional(v.number()),
};

type WalletInput = {
  coin: string;
  networkKey: string;
  address: string;
  label?: string;
  minDepositCents: number;
  minWithdrawalCents: number;
  withdrawalFeeCents: number;
  withdrawalsEnabled: boolean;
};

function validate(input: WalletInput) {
  const coin = input.coin.trim().toUpperCase();
  if (!/^[A-Z0-9]{2,10}$/.test(coin)) fail("VALIDATION", "Coin must be a 2–10 character ticker, e.g. USDT.");
  if (!isNetworkKey(input.networkKey)) fail("VALIDATION", "Choose a supported network.");
  const address = input.address.trim();
  if (!isValidAddress(input.networkKey, address)) fail("INVALID_ADDRESS", `That isn't a valid ${NETWORKS[input.networkKey].label} address.`);
  assertCents(input.minDepositCents, { min: 100, label: "Minimum deposit" });
  assertCents(input.minWithdrawalCents, { min: 0, label: "Minimum withdrawal" });
  assertCents(input.withdrawalFeeCents, { min: 0, label: "Withdrawal fee" });
  if (input.withdrawalsEnabled && input.withdrawalFeeCents >= input.minWithdrawalCents) {
    fail("VALIDATION", "The withdrawal fee must be lower than the minimum withdrawal.");
  }
  const label = input.label?.trim() || undefined;
  if (label && label.length > 60) fail("VALIDATION", "Keep the label under 60 characters.");
  return { coin, networkKey: input.networkKey, network: NETWORKS[input.networkKey].label, address, label };
}

export const create = mutation({
  args: walletFields,
  returns: v.id("wallets"),
  handler: async (ctx, args) => {
    const admin = await requireAdmin(ctx);
    const clean = validate(args);
    const now = Date.now();
    const doc = {
      ...clean,
      isActive: args.isActive,
      minDepositCents: args.minDepositCents,
      minWithdrawalCents: args.minWithdrawalCents,
      withdrawalFeeCents: args.withdrawalFeeCents,
      withdrawalsEnabled: args.withdrawalsEnabled,
      sortOrder: args.sortOrder ?? now,
      createdAt: now,
      updatedAt: now,
    };
    const id = await ctx.db.insert("wallets", doc);
    await writeAudit(ctx, { actorId: admin._id, actorRole: "admin", action: "wallet.create", targetTable: "wallets", targetId: id, after: doc });
    return id;
  },
});

async function pendingDeposits(ctx: QueryCtx, walletId: Doc<"wallets">["_id"]) {
  return (await ctx.db.query("deposits").withIndex("by_wallet", (q) => q.eq("walletId", walletId).eq("status", "pending")).take(1)).length;
}

export const update = mutation({
  args: { walletId: v.id("wallets"), ...walletFields },
  returns: v.null(),
  handler: async (ctx, { walletId, ...args }) => {
    const admin = await requireAdmin(ctx);
    const w = await ctx.db.get("wallets", walletId);
    if (w === null || w.deletedAt !== undefined) fail("NOT_FOUND", "Wallet not found.");
    const clean = validate(args);
    const addressChanged = clean.address !== w.address || clean.networkKey !== w.networkKey || clean.coin !== w.coin;
    if (addressChanged && (await pendingDeposits(ctx, walletId)) > 0) {
      fail("INVALID_STATE", "This wallet has pending deposits. Resolve them first, or add a new wallet instead of changing this address.");
    }
    const patch = {
      ...clean,
      isActive: args.isActive,
      minDepositCents: args.minDepositCents,
      minWithdrawalCents: args.minWithdrawalCents,
      withdrawalFeeCents: args.withdrawalFeeCents,
      withdrawalsEnabled: args.withdrawalsEnabled,
      sortOrder: args.sortOrder ?? w.sortOrder,
      updatedAt: Date.now(),
    };
    await ctx.db.patch("wallets", walletId, patch);
    const { _id, _creationTime, ...before } = w;
    void _id;
    void _creationTime;
    await writeAudit(ctx, { actorId: admin._id, actorRole: "admin", action: "wallet.update", targetTable: "wallets", targetId: walletId, before, after: patch });
    return null;
  },
});

export const toggleActive = mutation({
  args: { walletId: v.id("wallets"), isActive: v.boolean() },
  returns: v.null(),
  handler: async (ctx, args) => {
    const admin = await requireAdmin(ctx);
    const w = await ctx.db.get("wallets", args.walletId);
    if (w === null || w.deletedAt !== undefined) fail("NOT_FOUND", "Wallet not found.");
    if (w.isActive === args.isActive) return null;
    await ctx.db.patch("wallets", w._id, { isActive: args.isActive, updatedAt: Date.now() });
    await writeAudit(ctx, {
      actorId: admin._id,
      actorRole: "admin",
      action: "wallet.toggle",
      targetTable: "wallets",
      targetId: w._id,
      before: { isActive: w.isActive },
      after: { isActive: args.isActive },
    });
    return null;
  },
});

/** Soft delete. Blocked while the wallet has pending deposits (docs/04 §5). */
export const remove = mutation({
  args: { walletId: v.id("wallets") },
  returns: v.null(),
  handler: async (ctx, args) => {
    const admin = await requireAdmin(ctx);
    const w = await ctx.db.get("wallets", args.walletId);
    if (w === null || w.deletedAt !== undefined) fail("NOT_FOUND", "Wallet not found.");
    const pending = await pendingDeposits(ctx, w._id);
    if (pending > 0) fail("INVALID_STATE", "This wallet has pending deposits. Approve or reject them before deleting it.");
    await ctx.db.patch("wallets", w._id, { deletedAt: Date.now(), isActive: false, withdrawalsEnabled: false, updatedAt: Date.now() });
    await writeAudit(ctx, { actorId: admin._id, actorRole: "admin", action: "wallet.delete", targetTable: "wallets", targetId: w._id, before: { address: w.address, coin: w.coin, network: w.network } });
    return null;
  },
});

/** Inline "Fees & minimums" table: one Save for every row (docs/06 §13). */
export const updateFees = mutation({
  args: {
    rows: v.array(
      v.object({
        walletId: v.id("wallets"),
        minDepositCents: v.number(),
        minWithdrawalCents: v.number(),
        withdrawalFeeCents: v.number(),
      }),
    ),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const admin = await requireAdmin(ctx);
    if (args.rows.length > 100) fail("VALIDATION", "Too many rows.");
    for (const row of args.rows) {
      const w = await ctx.db.get("wallets", row.walletId);
      if (w === null || w.deletedAt !== undefined) fail("NOT_FOUND", "Wallet not found.");
      assertCents(row.minDepositCents, { min: 100, label: `${w.coin} minimum deposit` });
      assertCents(row.minWithdrawalCents, { min: 0, label: `${w.coin} minimum withdrawal` });
      assertCents(row.withdrawalFeeCents, { min: 0, label: `${w.coin} withdrawal fee` });
      if (w.withdrawalsEnabled && row.withdrawalFeeCents >= row.minWithdrawalCents) {
        fail("VALIDATION", `${w.coin} · ${w.network}: the fee must be lower than the minimum withdrawal.`);
      }
      const changed =
        row.minDepositCents !== w.minDepositCents ||
        row.minWithdrawalCents !== w.minWithdrawalCents ||
        row.withdrawalFeeCents !== w.withdrawalFeeCents;
      if (!changed) continue;
      const after = { minDepositCents: row.minDepositCents, minWithdrawalCents: row.minWithdrawalCents, withdrawalFeeCents: row.withdrawalFeeCents };
      await ctx.db.patch("wallets", w._id, { ...after, updatedAt: Date.now() });
      await writeAudit(ctx, {
        actorId: admin._id,
        actorRole: "admin",
        action: "wallet.update",
        targetTable: "wallets",
        targetId: w._id,
        before: { minDepositCents: w.minDepositCents, minWithdrawalCents: w.minWithdrawalCents, withdrawalFeeCents: w.withdrawalFeeCents },
        after,
      });
    }
    return null;
  },
});
