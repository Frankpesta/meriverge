// Earnings engine maths — docs/04-business-logic.md §9. Pure functions, no Convex imports,
// so the same code runs on the server and in the invest panel (re-exported from /lib/schedule.ts).
import type { PayoutFrequency, RatePeriod, TermUnit } from "./validators";

export const DAY_MS = 86_400_000;

export type PlanTerms = {
  rateBps: number;
  ratePeriod: RatePeriod;
  termValue: number;
  termUnit: TermUnit;
  payoutFrequency: PayoutFrequency;
};

/** Adds calendar months in UTC, clamping to the last day of the target month (Jan 31 + 1 → Feb 28/29). */
export function addMonthsUtc(ts: number, months: number): number {
  const d = new Date(ts);
  const y = d.getUTCFullYear();
  const m = d.getUTCMonth() + months;
  const targetYear = y + Math.floor(m / 12);
  const targetMonth = ((m % 12) + 12) % 12;
  const lastDay = new Date(Date.UTC(targetYear, targetMonth + 1, 0)).getUTCDate();
  const day = Math.min(d.getUTCDate(), lastDay);
  return Date.UTC(
    targetYear,
    targetMonth,
    day,
    d.getUTCHours(),
    d.getUTCMinutes(),
    d.getUTCSeconds(),
    d.getUTCMilliseconds(),
  );
}

export function termEndAt(startAt: number, termValue: number, termUnit: TermUnit): number {
  switch (termUnit) {
    case "days":
      return startAt + termValue * DAY_MS;
    case "weeks":
      return startAt + termValue * 7 * DAY_MS;
    case "months":
      return addMonthsUtc(startAt, termValue);
  }
}

export function termDays(startAt: number, termValue: number, termUnit: TermUnit): number {
  if (termUnit === "days") return termValue;
  if (termUnit === "weeks") return termValue * 7;
  return Math.round((termEndAt(startAt, termValue, termUnit) - startAt) / DAY_MS);
}

/** Number of rate periods in the term, as an exact fraction num/den. */
function periodsFraction(terms: PlanTerms, days: number): { num: bigint; den: bigint } {
  switch (terms.ratePeriod) {
    case "day":
      return { num: BigInt(days), den: BigInt(1) };
    case "week":
      return { num: BigInt(days), den: BigInt(7) };
    case "month":
      return terms.termUnit === "months" ? { num: BigInt(terms.termValue), den: BigInt(1) } : { num: BigInt(days), den: BigInt(30) };
    case "term":
      return { num: BigInt(1), den: BigInt(1) };
  }
}

export function payoutsTotalFor(terms: PlanTerms, days: number): number {
  switch (terms.payoutFrequency) {
    case "daily":
      return days;
    case "weekly":
      return Math.floor(days / 7);
    case "monthly":
      return terms.termUnit === "months" ? terms.termValue : Math.floor(days / 30);
    case "at_maturity":
      return 1;
  }
}

export type Schedule = {
  startAt: number;
  endAt: number;
  termDays: number;
  totalEarningsCents: number;
  payoutsTotal: number;
  perPayoutCents: number;
  lastPayoutCents: number;
};

export function computeSchedule(terms: PlanTerms, principalCents: number, startAt: number): Schedule {
  if (!Number.isSafeInteger(principalCents) || principalCents <= 0) {
    throw new Error("principalCents must be a positive integer");
  }
  const endAt = termEndAt(startAt, terms.termValue, terms.termUnit);
  const days = termDays(startAt, terms.termValue, terms.termUnit);
  const { num, den } = periodsFraction(terms, days);
  const total = Number((BigInt(principalCents) * BigInt(terms.rateBps) * num) / (BigInt(10_000) * den));
  const payoutsTotal = payoutsTotalFor(terms, days);
  if (payoutsTotal < 1) throw new Error("Plan term is too short for its payout frequency");
  const perPayoutCents = Math.floor(total / payoutsTotal);
  const lastPayoutCents = total - perPayoutCents * (payoutsTotal - 1);
  return { startAt, endAt, termDays: days, totalEarningsCents: total, payoutsTotal, perPayoutCents, lastPayoutCents };
}

/** Amount of payout k (1-based). The last payout carries the rounding remainder. */
export function payoutAmount(schedule: Schedule, k: number): number {
  if (k < 1 || k > schedule.payoutsTotal) throw new Error(`payout index ${k} out of range`);
  return k === schedule.payoutsTotal ? schedule.lastPayoutCents : schedule.perPayoutCents;
}

/** Time of payout k (1-based). The final payout is always at endAt. */
export function payoutTime(terms: PlanTerms, schedule: Schedule, k: number): number {
  if (k < 1 || k > schedule.payoutsTotal) throw new Error(`payout index ${k} out of range`);
  if (k === schedule.payoutsTotal) return schedule.endAt;
  switch (terms.payoutFrequency) {
    case "daily":
      return schedule.startAt + k * DAY_MS;
    case "weekly":
      return schedule.startAt + k * 7 * DAY_MS;
    case "monthly":
      return addMonthsUtc(schedule.startAt, k);
    case "at_maturity":
      return schedule.endAt;
  }
}

export function payoutTimes(terms: PlanTerms, schedule: Schedule): number[] {
  return Array.from({ length: schedule.payoutsTotal }, (_, i) => payoutTime(terms, schedule, i + 1));
}

/**
 * Plan validation — docs/04-business-logic.md §8. Returns a list of human-readable problems (empty = valid).
 * Shared by admin.plans.* (server) and the plan editor (client).
 */
export function validatePlanTerms(
  terms: PlanTerms & { minCents: number; maxCents: number },
): string[] {
  const problems: string[] = [];
  if (!Number.isInteger(terms.rateBps) || terms.rateBps < 1 || terms.rateBps > 100_000) {
    problems.push("Rate must be between 0.01% and 1,000%.");
  }
  if (!Number.isInteger(terms.termValue) || terms.termValue < 1 || terms.termValue > 3650) {
    problems.push("Term must be a whole number of at least 1.");
  }
  if (!Number.isSafeInteger(terms.minCents) || terms.minCents < 100) problems.push("Minimum must be at least $1.");
  if (!Number.isSafeInteger(terms.maxCents) || terms.maxCents < terms.minCents) {
    problems.push("Maximum must be at least the minimum.");
  }
  const days = terms.termUnit === "days" ? terms.termValue : terms.termUnit === "weeks" ? terms.termValue * 7 : terms.termValue * 28;
  if (terms.payoutFrequency === "weekly" && days < 7) problems.push("Weekly payouts need a term of at least 1 week.");
  if (terms.payoutFrequency === "monthly" && terms.termUnit !== "months" && days < 30) {
    problems.push("Monthly payouts need a term in months or of at least 30 days.");
  }
  return problems;
}
