import type { Doc } from "../_generated/dataModel";
import type { MutationCtx } from "../_generated/server";
import { writeAudit } from "./audit";
import { postLedgerEntry } from "./ledger";
import { bpsOf } from "./money";
import { notify } from "./notify";
import { getSettings } from "./settings";

/**
 * docs/04 §10 — called inside admin deposit approval AFTER the deposit is patched to "deposited".
 * Pays the referrer once per referred user, only on that user's first deposited deposit.
 */
export async function maybeRewardReferral(ctx: MutationCtx, user: Doc<"users">, deposit: Doc<"deposits">, creditedCents: number) {
  if (!user.referredBy) return null;
  const already = await ctx.db
    .query("referralRewards")
    .withIndex("by_referred", (q) => q.eq("referredUserId", user._id))
    .first();
  if (already !== null) return null;
  const deposited = await ctx.db
    .query("deposits")
    .withIndex("by_user_status", (q) => q.eq("userId", user._id).eq("status", "deposited"))
    .take(2);
  // This deposit is already "deposited", so it must be the only one.
  if (deposited.length !== 1 || deposited[0]._id !== deposit._id) return null;

  const referrer = await ctx.db.get("users", user.referredBy);
  if (referrer === null || referrer.status === "suspended" || referrer.role === "admin") return null;

  const settings = await getSettings(ctx);
  const amountCents = bpsOf(creditedCents, settings.referralBps);
  if (amountCents <= 0) return null;

  const rewardId = await ctx.db.insert("referralRewards", {
    referrerId: referrer._id,
    referredUserId: user._id,
    depositId: deposit._id,
    percentBps: settings.referralBps,
    amountCents,
    createdAt: Date.now(),
  });
  const referredFirstName = user.firstName ?? "Your referral";
  await postLedgerEntry(ctx, {
    userId: referrer._id,
    type: "referral_reward",
    description: `Referral reward · ${referredFirstName}'s first deposit`,
    dAvailable: amountCents,
    lifetime: { referral: amountCents },
    links: { referralRewardId: rewardId },
  });
  await writeAudit(ctx, {
    actorRole: "system",
    action: "referral.reward",
    targetTable: "referralRewards",
    targetId: rewardId,
    subjectUserId: referrer._id,
    meta: { referredUserId: user._id, depositId: deposit._id, percentBps: settings.referralBps, amountCents },
  });
  await notify(ctx, referrer._id, {
    kind: "referral.reward",
    title: "Referral reward credited",
    body: `${referredFirstName} made their first deposit. Your reward has been added to your available balance.`,
    href: "/dashboard/referrals",
    email: { template: "referral.reward", props: { referredFirstName, amountCents }, category: "critical" },
  });
  return { rewardId, amountCents };
}
