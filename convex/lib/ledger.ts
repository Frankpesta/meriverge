import type { Doc, Id } from "../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../_generated/server";
import { fail } from "./errors";
import { assertCents } from "./money";
import { nextRef } from "./refs";
import type { LedgerType } from "./validators";

// Rule 2: balances change ONLY through postLedgerEntry. Nothing else patches `balances`.

export type Buckets = { available: number; earnings: number; invested: number; pendingWithdrawal: number };

export type LedgerLinks = {
  depositId?: Id<"deposits">;
  withdrawalId?: Id<"withdrawals">;
  investmentId?: Id<"investments">;
  payoutId?: Id<"payouts">;
  adjustmentId?: Id<"adjustments">;
  referralRewardId?: Id<"referralRewards">;
};

export type PostLedgerEntryArgs = {
  userId: Id<"users">;
  type: LedgerType;
  description: string;
  dAvailable?: number;
  dEarnings?: number;
  dInvested?: number;
  dPendingWithdrawal?: number;
  links?: LedgerLinks;
  /** Reuse the linked object's ref (DEP-…, WDR-…, INV-…, ADJ-…). Required when one of those is linked. */
  ref?: string;
  createdBy?: Id<"users">;
  lifetime?: { deposited?: number; withdrawn?: number; earnings?: number; referral?: number };
};

const OWN_REF_PREFIX = {
  earning: "ERN",
  maturity_release: "MAT",
  reinvest: "RIN",
  referral_reward: "REF",
  investment_cancel: "CAN",
} as const;

export async function getBalanceRow(
  ctx: QueryCtx,
  userId: Id<"users">,
): Promise<Doc<"balances"> | null> {
  return await ctx.db
    .query("balances")
    .withIndex("by_user", (q) => q.eq("userId", userId))
    .unique();
}

/** Creates the zeroed balances row if missing. Used at sign-up and lazily by postLedgerEntry. */
export async function ensureBalanceRow(ctx: MutationCtx, userId: Id<"users">): Promise<Doc<"balances">> {
  const existing = await getBalanceRow(ctx, userId);
  if (existing !== null) return existing;
  const id = await ctx.db.insert("balances", {
    userId,
    availableCents: 0,
    earningsCents: 0,
    investedCents: 0,
    pendingWithdrawalCents: 0,
    lifetimeDepositedCents: 0,
    lifetimeWithdrawnCents: 0,
    lifetimeEarningsCents: 0,
    lifetimeReferralCents: 0,
    updatedAt: Date.now(),
  });
  const row = await ctx.db.get("balances", id);
  if (row === null) throw new Error("balances row vanished");
  return row;
}

export async function postLedgerEntry(
  ctx: MutationCtx,
  args: PostLedgerEntryArgs,
): Promise<{ entryId: Id<"ledgerEntries">; ref: string; after: Buckets }> {
  const dAvailable = assertCents(args.dAvailable ?? 0, { label: "Available delta" });
  const dEarnings = assertCents(args.dEarnings ?? 0, { label: "Earnings delta" });
  const dInvested = assertCents(args.dInvested ?? 0, { label: "Invested delta" });
  const dPendingWithdrawal = assertCents(args.dPendingWithdrawal ?? 0, { label: "Pending delta" });
  if (dAvailable === 0 && dEarnings === 0 && dInvested === 0 && dPendingWithdrawal === 0) {
    throw new Error("postLedgerEntry: at least one delta must be non-zero");
  }

  const lifetime = args.lifetime ?? {};
  for (const value of Object.values(lifetime)) {
    if (value !== undefined) assertCents(value, { min: 0, label: "Lifetime increment" });
  }

  const row = await ensureBalanceRow(ctx, args.userId);
  const after: Buckets = {
    available: row.availableCents + dAvailable,
    earnings: row.earningsCents + dEarnings,
    invested: row.investedCents + dInvested,
    pendingWithdrawal: row.pendingWithdrawalCents + dPendingWithdrawal,
  };
  if (after.available < 0 || after.earnings < 0 || after.invested < 0 || after.pendingWithdrawal < 0) {
    fail("INSUFFICIENT_FUNDS", "Insufficient funds for this action.");
  }

  // Reference: linked objects keep one ref per thing; otherwise a fresh ref by type.
  let ref = args.ref;
  if (ref === undefined) {
    const prefix = OWN_REF_PREFIX[args.type as keyof typeof OWN_REF_PREFIX];
    if (prefix === undefined) {
      throw new Error(`postLedgerEntry: type "${args.type}" must reuse its linked object's ref`);
    }
    ref = await nextRef(ctx, prefix);
  }

  const now = Date.now();
  await ctx.db.patch("balances", row._id, {
    availableCents: after.available,
    earningsCents: after.earnings,
    investedCents: after.invested,
    pendingWithdrawalCents: after.pendingWithdrawal,
    lifetimeDepositedCents: row.lifetimeDepositedCents + (lifetime.deposited ?? 0),
    lifetimeWithdrawnCents: row.lifetimeWithdrawnCents + (lifetime.withdrawn ?? 0),
    lifetimeEarningsCents: row.lifetimeEarningsCents + (lifetime.earnings ?? 0),
    lifetimeReferralCents: row.lifetimeReferralCents + (lifetime.referral ?? 0),
    updatedAt: now,
  });

  const entryId = await ctx.db.insert("ledgerEntries", {
    userId: args.userId,
    ref,
    type: args.type,
    dAvailable,
    dEarnings,
    dInvested,
    dPendingWithdrawal,
    after,
    ...args.links,
    description: args.description,
    createdBy: args.createdBy,
    createdAt: now,
  });

  return { entryId, ref, after };
}

/** Investments spend available first, then earnings. */
export function splitAvailableFirst(
  amount: number,
  balance: { availableCents: number; earningsCents: number },
): { fromAvailable: number; fromEarnings: number } {
  assertCents(amount, { min: 1 });
  if (amount > balance.availableCents + balance.earningsCents) {
    fail("INSUFFICIENT_FUNDS", "You don't have enough withdrawable funds.");
  }
  const fromAvailable = Math.min(amount, balance.availableCents);
  return { fromAvailable, fromEarnings: amount - fromAvailable };
}

/** Withdrawals hold earnings first, then available. */
export function splitEarningsFirst(
  amount: number,
  balance: { availableCents: number; earningsCents: number },
): { fromAvailable: number; fromEarnings: number } {
  assertCents(amount, { min: 1 });
  if (amount > balance.availableCents + balance.earningsCents) {
    fail("INSUFFICIENT_FUNDS", "You don't have enough withdrawable funds.");
  }
  const fromEarnings = Math.min(amount, balance.earningsCents);
  return { fromAvailable: amount - fromEarnings, fromEarnings };
}

export function withdrawableCents(balance: { availableCents: number; earningsCents: number }): number {
  return balance.availableCents + balance.earningsCents;
}

/**
 * Checks Σ ledger deltas == balances and all buckets ≥ 0 for one user.
 * Used by tests and the nightly drift check (docs/10-security.md §4).
 */
export async function verifyLedger(
  ctx: QueryCtx,
  userId: Id<"users">,
): Promise<{ ok: boolean; expected: Buckets; actual: Buckets | null }> {
  const expected: Buckets = { available: 0, earnings: 0, invested: 0, pendingWithdrawal: 0 };
  for await (const e of ctx.db.query("ledgerEntries").withIndex("by_user_time", (q) => q.eq("userId", userId))) {
    expected.available += e.dAvailable;
    expected.earnings += e.dEarnings;
    expected.invested += e.dInvested;
    expected.pendingWithdrawal += e.dPendingWithdrawal;
  }
  const row = await getBalanceRow(ctx, userId);
  const actual: Buckets | null = row
    ? {
        available: row.availableCents,
        earnings: row.earningsCents,
        invested: row.investedCents,
        pendingWithdrawal: row.pendingWithdrawalCents,
      }
    : null;
  const zero = { available: 0, earnings: 0, invested: 0, pendingWithdrawal: 0 };
  const a = actual ?? zero;
  const ok =
    a.available === expected.available &&
    a.earnings === expected.earnings &&
    a.invested === expected.invested &&
    a.pendingWithdrawal === expected.pendingWithdrawal &&
    a.available >= 0 &&
    a.earnings >= 0 &&
    a.invested >= 0 &&
    a.pendingWithdrawal >= 0;
  return { ok, expected, actual };
}
