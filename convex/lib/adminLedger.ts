import { v } from "convex/values";
import type { Doc } from "../_generated/dataModel";
import type { QueryCtx } from "../_generated/server";
import { displayName } from "./labels";
import { vLedgerType } from "./validators";

// Admin view of a ledger entry (docs/06 §10–11). Shared by admin users (Ledger tab) and the global ledger.
const vBuckets = v.object({ available: v.number(), earnings: v.number(), invested: v.number(), pendingWithdrawal: v.number() });

export const vAdminEntry = v.object({
  id: v.id("ledgerEntries"),
  ref: v.string(),
  type: vLedgerType,
  description: v.string(),
  dAvailable: v.number(),
  dEarnings: v.number(),
  dInvested: v.number(),
  dPendingWithdrawal: v.number(),
  after: vBuckets,
  createdAt: v.number(),
  createdBy: v.optional(v.string()),
  user: v.object({ id: v.id("users"), name: v.string(), email: v.string(), publicRef: v.string() }),
});

export async function shapeAdminEntry(ctx: QueryCtx, e: Doc<"ledgerEntries">, cache = new Map<string, Doc<"users"> | null>()) {
  const load = async (id: Doc<"users">["_id"]) => {
    if (!cache.has(id)) cache.set(id, await ctx.db.get("users", id));
    return cache.get(id) ?? null;
  };
  const user = await load(e.userId);
  const by = e.createdBy ? await load(e.createdBy) : null;
  return {
    id: e._id,
    ref: e.ref,
    type: e.type,
    description: e.description,
    dAvailable: e.dAvailable,
    dEarnings: e.dEarnings,
    dInvested: e.dInvested,
    dPendingWithdrawal: e.dPendingWithdrawal,
    after: e.after,
    createdAt: e.createdAt,
    createdBy: by ? displayName(by) : undefined,
    user: { id: e.userId, name: user ? displayName(user) : "Unknown", email: user?.email ?? "", publicRef: user?.publicRef ?? "" },
  };
}

export const beforeOf = (e: Pick<Doc<"ledgerEntries">, "after" | "dAvailable" | "dEarnings" | "dInvested" | "dPendingWithdrawal">) => ({
  available: e.after.available - e.dAvailable,
  earnings: e.after.earnings - e.dEarnings,
  invested: e.after.invested - e.dInvested,
  pendingWithdrawal: e.after.pendingWithdrawal - e.dPendingWithdrawal,
});
