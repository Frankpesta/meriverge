import { describe, expect, test } from "vitest";
import { addMonthsUtc, computeSchedule, DAY_MS, payoutAmount, payoutTimes, validatePlanTerms, type PlanTerms } from "./schedule";

const start = Date.UTC(2026, 0, 31, 9, 30); // 31 Jan 2026 09:30 UTC

function totalPaid(terms: PlanTerms, principal: number, at = start) {
  const s = computeSchedule(terms, principal, at);
  let sum = 0;
  for (let k = 1; k <= s.payoutsTotal; k++) sum += payoutAmount(s, k);
  return { s, sum };
}

describe("addMonthsUtc", () => {
  test("clamps to month end, including leap years", () => {
    expect(new Date(addMonthsUtc(start, 1)).toISOString()).toBe("2026-02-28T09:30:00.000Z");
    expect(new Date(addMonthsUtc(Date.UTC(2028, 0, 31), 1)).toISOString()).toBe("2028-02-29T00:00:00.000Z");
    expect(new Date(addMonthsUtc(start, 12)).toISOString()).toBe("2027-01-31T09:30:00.000Z");
  });
});

describe("computeSchedule", () => {
  test("daily payouts, daily rate: totals and remainder on the last payout", () => {
    const terms: PlanTerms = { rateBps: 140, ratePeriod: "day", termValue: 30, termUnit: "days", payoutFrequency: "daily" };
    const { s, sum } = totalPaid(terms, 100_001);
    expect(s.termDays).toBe(30);
    expect(s.totalEarningsCents).toBe(Math.floor((100_001 * 140 * 30) / 10_000)); // 42000
    expect(s.payoutsTotal).toBe(30);
    expect(sum).toBe(s.totalEarningsCents);
    expect(s.lastPayoutCents).toBe(s.totalEarningsCents - s.perPayoutCents * 29);
  });

  test("odd remainder goes to the last payout", () => {
    const terms: PlanTerms = { rateBps: 1_000, ratePeriod: "term", termValue: 3, termUnit: "weeks", payoutFrequency: "weekly" };
    const { s, sum } = totalPaid(terms, 1_001); // total 100 → 33,33,34
    expect(s.totalEarningsCents).toBe(100);
    expect([payoutAmount(s, 1), payoutAmount(s, 2), payoutAmount(s, 3)]).toEqual([33, 33, 34]);
    expect(sum).toBe(100);
  });

  test("monthly plan in months uses calendar months and ends on endAt", () => {
    const terms: PlanTerms = { rateBps: 800, ratePeriod: "month", termValue: 12, termUnit: "months", payoutFrequency: "monthly" };
    const { s, sum } = totalPaid(terms, 1_000_00);
    expect(s.payoutsTotal).toBe(12);
    expect(s.totalEarningsCents).toBe(96_000); // 8% × 12 on $1,000 = $960
    expect(sum).toBe(s.totalEarningsCents);
    const times = payoutTimes(terms, s);
    expect(new Date(times[0]).toISOString()).toBe("2026-02-28T09:30:00.000Z");
    expect(times[11]).toBe(s.endAt);
    expect(new Date(s.endAt).toISOString()).toBe("2027-01-31T09:30:00.000Z");
    expect(s.termDays).toBe(365);
  });

  test("monthly rate on a day term uses termDays/30", () => {
    const terms: PlanTerms = { rateBps: 300, ratePeriod: "month", termValue: 90, termUnit: "days", payoutFrequency: "monthly" };
    const { s, sum } = totalPaid(terms, 50_000);
    expect(s.totalEarningsCents).toBe(Math.floor((50_000 * 300 * 90) / (10_000 * 30))); // 4500
    expect(s.payoutsTotal).toBe(3);
    expect(sum).toBe(4_500);
  });

  test("weekly rate on a 10-day term is fractional periods, floored once", () => {
    const terms: PlanTerms = { rateBps: 700, ratePeriod: "week", termValue: 10, termUnit: "days", payoutFrequency: "at_maturity" };
    const { s } = totalPaid(terms, 10_000);
    expect(s.totalEarningsCents).toBe(Math.floor((10_000 * 700 * 10) / (10_000 * 7))); // 1000
    expect(s.payoutsTotal).toBe(1);
    expect(payoutTimes(terms, s)).toEqual([start + 10 * DAY_MS]);
  });

  test("weekly payouts on a non-multiple term: final payout at endAt", () => {
    const terms: PlanTerms = { rateBps: 100, ratePeriod: "day", termValue: 17, termUnit: "days", payoutFrequency: "weekly" };
    const s = computeSchedule(terms, 10_000, start);
    expect(s.payoutsTotal).toBe(2);
    expect(payoutTimes(terms, s)).toEqual([start + 7 * DAY_MS, start + 17 * DAY_MS]);
  });

  test("large principals don't lose precision", () => {
    const terms: PlanTerms = { rateBps: 99_999, ratePeriod: "day", termValue: 365, termUnit: "days", payoutFrequency: "at_maturity" };
    const s = computeSchedule(terms, 1_000_000_000, start);
    expect(s.totalEarningsCents).toBe(Number((1_000_000_000n * 99_999n * 365n) / 10_000n));
  });

  test("rejects terms too short for the payout frequency", () => {
    const terms: PlanTerms = { rateBps: 100, ratePeriod: "day", termValue: 5, termUnit: "days", payoutFrequency: "weekly" };
    expect(() => computeSchedule(terms, 10_000, start)).toThrow(/too short/);
  });
});

describe("validatePlanTerms", () => {
  const base = { rateBps: 140, ratePeriod: "day", termValue: 30, termUnit: "days", payoutFrequency: "daily", minCents: 10_000, maxCents: 500_000 } as const;
  test("accepts a valid plan", () => expect(validatePlanTerms({ ...base })).toEqual([]));
  test("flags bad rate, min, max and interval", () => {
    expect(validatePlanTerms({ ...base, rateBps: 0 })).toHaveLength(1);
    expect(validatePlanTerms({ ...base, minCents: 50 })).toHaveLength(1);
    expect(validatePlanTerms({ ...base, maxCents: 9_999 })).toHaveLength(1);
    expect(validatePlanTerms({ ...base, termValue: 20, payoutFrequency: "monthly" })).toHaveLength(1);
  });
});
