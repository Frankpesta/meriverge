import type { Doc, Id } from "../_generated/dataModel";
import type { MutationCtx } from "../_generated/server";
import { writeAudit } from "./audit";
import { postLedgerEntry } from "./ledger";
import { notify } from "./notify";
import { nextRef } from "./refs";
import { computeSchedule, payoutAmount, payoutTime, type PlanTerms } from "./schedule";

// The earnings engine (docs/04 §9). Pure functions of the investment's frozen terms snapshot —
// the live plan is never read for maths.

export function termsOf(inv: Pick<Doc<"investments">, "terms">): PlanTerms {
  return {
    rateBps: inv.terms.rateBps,
    ratePeriod: inv.terms.ratePeriod,
    termValue: inv.terms.termValue,
    termUnit: inv.terms.termUnit,
    payoutFrequency: inv.terms.payoutFrequency,
  };
}

export function scheduleOf(inv: Pick<Doc<"investments">, "terms" | "principalCents" | "startAt">) {
  return computeSchedule(termsOf(inv), inv.principalCents, inv.startAt);
}

/**
 * Pays the next payout if it's due (or `force`). Idempotent: a payouts row for the index means it was
 * already paid, so we only repair the pointers. Returns true when a payout was recorded.
 */
export async function payNext(ctx: MutationCtx, investmentId: Id<"investments">, now: number, force = false): Promise<boolean> {
  const inv = await ctx.db.get("investments", investmentId);
  if (inv === null || inv.status !== "active" || inv.nextPayoutAt === undefined) return false;
  if (!force && inv.nextPayoutAt > now) return false;
  const schedule = scheduleOf(inv);
  const k = inv.payoutsMade + 1;
  if (k > schedule.payoutsTotal) {
    await ctx.db.patch("investments", inv._id, { nextPayoutAt: undefined });
    return false;
  }
  const nextAt = k < schedule.payoutsTotal ? payoutTime(termsOf(inv), schedule, k + 1) : undefined;

  const existing = await ctx.db
    .query("payouts")
    .withIndex("by_investment", (q) => q.eq("investmentId", inv._id).eq("index", k))
    .unique();
  if (existing !== null) {
    await ctx.db.patch("investments", inv._id, {
      payoutsMade: k,
      paidEarningsCents: inv.paidEarningsCents + existing.amountCents,
      nextPayoutAt: nextAt,
    });
    return false;
  }

  const amount = payoutAmount(schedule, k);
  const payoutId = await ctx.db.insert("payouts", {
    investmentId: inv._id,
    userId: inv.userId,
    index: k,
    amountCents: amount,
    scheduledFor: payoutTime(termsOf(inv), schedule, k),
    paidAt: now,
  });
  if (amount > 0) {
    await postLedgerEntry(ctx, {
      userId: inv.userId,
      type: "earning",
      description: `${inv.terms.name} · payout ${k} of ${schedule.payoutsTotal}`,
      dEarnings: amount,
      lifetime: { earnings: amount },
      links: { investmentId: inv._id, payoutId },
    });
  }
  await ctx.db.patch("investments", inv._id, { payoutsMade: k, paidEarningsCents: inv.paidEarningsCents + amount, nextPayoutAt: nextAt });
  await writeAudit(ctx, {
    actorRole: "system",
    action: "investment.payout",
    targetTable: "investments",
    targetId: inv._id,
    subjectUserId: inv.userId,
    meta: { index: k, of: schedule.payoutsTotal, amountCents: amount, ref: inv.ref },
  });
  if (amount > 0) {
    await notify(ctx, inv.userId, {
      kind: "investment.earning",
      title: `Earnings credited · ${inv.terms.name}`,
      body: `$${(amount / 100).toFixed(2)} — payout ${k} of ${schedule.payoutsTotal}.`,
      href: `/dashboard/investments/${inv._id}`,
      email: {
        template: "investment.earning",
        props: { planName: inv.terms.name, amountCents: amount, index: k, total: schedule.payoutsTotal, investmentId: inv._id, ref: inv.ref },
        category: "earnings",
      },
    });
  }
  return true;
}

type LatestPlan = Doc<"plans">;

/** Creates an investment row (no ledger). Shared by invest + auto-reinvest. */
export async function insertInvestment(
  ctx: MutationCtx,
  args: { userId: Id<"users">; plan: LatestPlan; principalCents: number; autoReinvest: boolean; startAt: number; reinvestedFromId?: Id<"investments"> },
) {
  const p = args.plan;
  const terms = { rateBps: p.rateBps, ratePeriod: p.ratePeriod, termValue: p.termValue, termUnit: p.termUnit, payoutFrequency: p.payoutFrequency };
  const schedule = computeSchedule(terms, args.principalCents, args.startAt);
  const ref = await nextRef(ctx, "INV");
  const id = await ctx.db.insert("investments", {
    userId: args.userId,
    ref,
    planId: p._id,
    planFamilyId: p.familyId,
    terms: { name: p.name, tier: p.tier, service: p.service, ...terms },
    principalCents: args.principalCents,
    expectedTotalEarningsCents: schedule.totalEarningsCents,
    paidEarningsCents: 0,
    payoutsTotal: schedule.payoutsTotal,
    payoutsMade: 0,
    autoReinvest: args.autoReinvest && p.allowAutoReinvest,
    status: "active",
    startAt: args.startAt,
    endAt: schedule.endAt,
    nextPayoutAt: payoutTime(terms, schedule, 1),
    reinvestedFromId: args.reinvestedFromId,
    createdAt: args.startAt,
  });
  return { id, ref, schedule };
}

/**
 * Maturity (docs/04 §9 processMaturities). Pays any outstanding payouts first, then releases principal or
 * auto-reinvests into the family's latest active version when the principal fits its limits.
 */
export async function matureOne(ctx: MutationCtx, investmentId: Id<"investments">, now: number): Promise<"released" | "reinvested" | "skipped"> {
  let inv = await ctx.db.get("investments", investmentId);
  if (inv === null || inv.status !== "active" || inv.endAt > now) return "skipped";
  // Catch up: every payout is due by endAt.
  for (let guard = 0; guard < 2000 && inv.payoutsMade < inv.payoutsTotal; guard++) {
    await payNext(ctx, inv._id, now, true);
    inv = (await ctx.db.get("investments", investmentId))!;
  }
  const p = inv.principalCents;

  let reinvestBlocked: string | null = null;
  let target: LatestPlan | null = null;
  if (inv.autoReinvest) {
    target = await ctx.db
      .query("plans")
      .withIndex("by_family_version", (q) => q.eq("familyId", inv!.planFamilyId))
      .order("desc")
      .first();
    if (target === null || target.status !== "active") reinvestBlocked = "the plan is no longer offered";
    else if (p < target.minCents || p > target.maxCents) reinvestBlocked = "your principal is outside the plan's current limits";
    else if (!target.allowAutoReinvest) reinvestBlocked = "the plan no longer allows auto-reinvest";
  }

  await postLedgerEntry(ctx, {
    userId: inv.userId,
    type: "maturity_release",
    description: `Principal released · ${inv.terms.name}`,
    dInvested: -p,
    dAvailable: p,
    links: { investmentId: inv._id },
  });

  if (inv.autoReinvest && target && reinvestBlocked === null) {
    const next = await insertInvestment(ctx, { userId: inv.userId, plan: target, principalCents: p, autoReinvest: true, startAt: now, reinvestedFromId: inv._id });
    await postLedgerEntry(ctx, {
      userId: inv.userId,
      type: "reinvest",
      description: `Auto-reinvested · ${target.name}`,
      dAvailable: -p,
      dInvested: p,
      links: { investmentId: next.id },
    });
    await ctx.db.patch("investments", inv._id, { status: "reinvested", reinvestedIntoId: next.id, nextPayoutAt: undefined });
    await writeAudit(ctx, {
      actorRole: "system",
      action: "investment.reinvest",
      targetTable: "investments",
      targetId: inv._id,
      subjectUserId: inv.userId,
      meta: { from: inv.ref, to: next.ref, principalCents: p, toVersion: target.version },
    });
    await notify(ctx, inv.userId, {
      kind: "investment.matured",
      title: `${inv.terms.name} matured — auto-reinvested`,
      body: `Your principal of $${(p / 100).toFixed(2)} was reinvested as ${next.ref}.`,
      href: `/dashboard/investments/${next.id}`,
      email: {
        template: "investment.matured",
        props: { planName: inv.terms.name, principalCents: p, earnedCents: inv.paidEarningsCents, ref: inv.ref, newRef: next.ref, investmentId: next.id, outcome: "reinvested" },
        category: "critical",
      },
    });
    return "reinvested";
  }

  await ctx.db.patch("investments", inv._id, { status: "matured", nextPayoutAt: undefined });
  await writeAudit(ctx, {
    actorRole: "system",
    action: "investment.mature",
    targetTable: "investments",
    targetId: inv._id,
    subjectUserId: inv.userId,
    meta: { principalCents: p, reinvestBlocked },
  });
  await notify(ctx, inv.userId, {
    kind: "investment.matured",
    title: `${inv.terms.name} matured`,
    body: reinvestBlocked
      ? `Your principal of $${(p / 100).toFixed(2)} was released to your available balance. Auto-reinvest wasn't possible because ${reinvestBlocked}.`
      : `Your principal of $${(p / 100).toFixed(2)} was released to your available balance.`,
    href: `/dashboard/investments/${inv._id}`,
    email: {
      template: "investment.matured",
      props: { planName: inv.terms.name, principalCents: p, earnedCents: inv.paidEarningsCents, ref: inv.ref, investmentId: inv._id, outcome: "released", reason: reinvestBlocked ?? "" },
      category: "critical",
    },
  });
  return "released";
}
