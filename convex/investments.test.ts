import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { api, internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { postLedgerEntry } from "./lib/ledger";
import { signedInUser } from "./test.helpers";
import { adminSession, expectLedgerConsistent } from "./test.money";
import { makeTest } from "./test.setup";

const DAY = 86_400_000;
type T = ReturnType<typeof makeTest>;

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-01-31T09:00:00Z"));
});
afterEach(() => vi.useRealTimers());

async function world(planOver: Record<string, unknown> = {}) {
  const t = makeTest();
  const admin = await adminSession(t);
  const planId = await admin.as.mutation(api.admin.plans.create, {
    service: "crypto",
    tier: "Growth",
    name: "Crypto Growth",
    rateBps: 140,
    ratePeriod: "month",
    termValue: 12,
    termUnit: "months",
    minCents: 100_00,
    maxCents: 10_000_00,
    payoutFrequency: "monthly",
    isPopular: true,
    allowAutoReinvest: true,
    status: "active",
    ...planOver,
  });
  const user = await signedInUser(t, { email: "ada@example.com", kycStatus: "approved" });
  return { t, admin, planId, user };
}

async function fund(t: T, userId: Id<"users">, available: number, earnings = 0) {
  await t.run(async (ctx) => {
    await postLedgerEntry(ctx, { userId, type: "deposit", ref: "DEP-TEST", description: "seed", dAvailable: available, lifetime: { deposited: available } });
    if (earnings) await postLedgerEntry(ctx, { userId, type: "earning", description: "seed", dEarnings: earnings });
  });
}

async function runCrons(t: T) {
  await t.mutation(internal.investments.processDuePayouts, {});
  await t.finishAllScheduledFunctions(vi.runAllTimers);
  await t.mutation(internal.investments.processMaturities, {});
  await t.finishAllScheduledFunctions(vi.runAllTimers);
}

const balance = (t: T, userId: Id<"users">) => t.run((ctx) => ctx.db.query("balances").withIndex("by_user", (q) => q.eq("userId", userId)).unique());

describe("investments.create", () => {
  test("spends available first, locks principal, snapshots terms and schedules payout 1", async () => {
    const { t, planId, user } = await world();
    await fund(t, user.userId, 300_00, 400_00);
    const { investmentId, ref } = await user.as.mutation(api.investments.create, { planId, amountCents: 500_00, autoReinvest: true });
    expect(ref).toBe("INV-000001");
    const b = await expectLedgerConsistent(t, user.userId);
    expect(b).toEqual({ available: 0, earnings: 200_00, invested: 500_00, pendingWithdrawal: 0 });
    const detail = await user.as.query(api.investments.get, { investmentId });
    expect(detail?.investment).toMatchObject({ status: "active", payoutsTotal: 12, expectedTotalEarningsCents: 84_00, autoReinvest: true });
    expect(new Date(detail!.investment.nextPayoutAt!).toISOString()).toMatch(/^2026-02-28T09:00/);
    expect(detail?.schedule).toHaveLength(12);
    expect(detail?.schedule.reduce((s, p) => s + p.cents, 0)).toBe(84_00);
  });

  test("min/max, funds, maintenance and stale versions are enforced", async () => {
    const { t, admin, planId, user } = await world();
    await fund(t, user.userId, 200_00);
    await expect(user.as.mutation(api.investments.create, { planId, amountCents: 99_99, autoReinvest: false })).rejects.toThrow(/minimum/);
    await expect(user.as.mutation(api.investments.create, { planId, amountCents: 10_000_01, autoReinvest: false })).rejects.toThrow(/maximum/);
    await expect(user.as.mutation(api.investments.create, { planId, amountCents: 200_01, autoReinvest: false })).rejects.toThrow(/enough withdrawable/);
    // Editing a term makes the old version stale.
    const v2 = await admin.as.mutation(api.admin.plans.update, {
      planId, service: "crypto", tier: "Growth", name: "Crypto Growth", rateBps: 150, ratePeriod: "month", termValue: 12, termUnit: "months",
      minCents: 100_00, maxCents: 10_000_00, payoutFrequency: "monthly", isPopular: true, allowAutoReinvest: true,
    });
    expect(v2).toMatchObject({ version: 2, newVersion: true });
    await expect(user.as.mutation(api.investments.create, { planId, amountCents: 100_00, autoReinvest: false })).rejects.toThrow(/updated or is no longer available/);
    await expect(user.as.mutation(api.investments.create, { planId: v2.planId, amountCents: 100_00, autoReinvest: false })).resolves.toBeTruthy();
  });

  test("auto-reinvest forced off when the plan disallows it", async () => {
    const { t, planId, user } = await world({ allowAutoReinvest: false });
    await fund(t, user.userId, 200_00);
    const { investmentId } = await user.as.mutation(api.investments.create, { planId, amountCents: 100_00, autoReinvest: true });
    expect((await user.as.query(api.investments.get, { investmentId }))?.investment.autoReinvest).toBe(false);
    await expect(user.as.mutation(api.investments.setAutoReinvest, { investmentId, autoReinvest: true })).rejects.toThrow(/doesn't allow/);
  });
});

describe("earnings engine (time travel)", () => {
  const cases = [
    { name: "daily", over: { rateBps: 50, ratePeriod: "day", termValue: 30, termUnit: "days", payoutFrequency: "daily" }, principal: 1_234_56, payouts: 30 },
    { name: "weekly", over: { rateBps: 300, ratePeriod: "week", termValue: 8, termUnit: "weeks", payoutFrequency: "weekly" }, principal: 777_77, payouts: 8 },
    { name: "monthly", over: {}, principal: 1_000_01, payouts: 12 },
    { name: "at maturity", over: { rateBps: 900, ratePeriod: "term", termValue: 90, termUnit: "days", payoutFrequency: "at_maturity" }, principal: 2_000_00, payouts: 1 },
  ] as const;

  for (const c of cases) {
    test(`${c.name}: total paid == expected exactly, then principal released`, async () => {
      const { t, planId, user } = await world({ ...c.over, minCents: 100_00 });
      await fund(t, user.userId, c.principal);
      const { investmentId } = await user.as.mutation(api.investments.create, { planId, amountCents: c.principal, autoReinvest: false });
      const before = await user.as.query(api.investments.get, { investmentId });
      const expected = before!.investment.expectedTotalEarningsCents;

      // Halfway: some payouts made, none early.
      vi.setSystemTime(new Date(before!.investment.startAt + (before!.investment.endAt - before!.investment.startAt) / 2));
      await runCrons(t);
      const mid = await user.as.query(api.investments.get, { investmentId });
      expect(mid!.investment.status).toBe("active");
      expect(mid!.investment.payoutsMade).toBeLessThan(c.payouts === 1 ? 1 : c.payouts);
      expect(mid!.schedule.filter((p) => p.paidAt !== undefined).every((p) => p.at <= Date.now())).toBe(true);

      // Past maturity.
      vi.setSystemTime(new Date(before!.investment.endAt + DAY));
      await runCrons(t);
      const after = await user.as.query(api.investments.get, { investmentId });
      expect(after!.investment).toMatchObject({ status: "matured", payoutsMade: c.payouts, paidEarningsCents: expected });
      expect(await expectLedgerConsistent(t, user.userId)).toEqual({ available: c.principal, earnings: expected, invested: 0, pendingWithdrawal: 0 });
      expect((await balance(t, user.userId))?.lifetimeEarningsCents).toBe(expected);

      // Crons are idempotent: running again changes nothing.
      await runCrons(t);
      expect(await expectLedgerConsistent(t, user.userId)).toEqual({ available: c.principal, earnings: expected, invested: 0, pendingWithdrawal: 0 });
    });
  }

  test("a duplicate payOne for the same payout is a no-op", async () => {
    const { t, planId, user } = await world();
    await fund(t, user.userId, 1_000_00);
    const { investmentId } = await user.as.mutation(api.investments.create, { planId, amountCents: 1_000_00, autoReinvest: false });
    vi.setSystemTime(new Date("2026-03-01T00:00:00Z")); // payout 1 due 28 Feb; payout 2 due 31 Mar
    await t.mutation(internal.investments.payOne, { investmentId });
    await t.mutation(internal.investments.payOne, { investmentId });
    const payouts = await t.run((ctx) => ctx.db.query("payouts").collect());
    expect(payouts.map((p) => p.index)).toEqual([1]);
    expect(await expectLedgerConsistent(t, user.userId)).toMatchObject({ earnings: 14_00 });
  });
});

describe("maturity", () => {
  test("auto-reinvest rolls principal into the LATEST version; old investment keeps its terms", async () => {
    const { t, admin, planId, user } = await world({ termValue: 1, termUnit: "months" });
    await fund(t, user.userId, 500_00);
    const { investmentId } = await user.as.mutation(api.investments.create, { planId, amountCents: 500_00, autoReinvest: true });
    const v2 = await admin.as.mutation(api.admin.plans.update, {
      planId, service: "crypto", tier: "Growth", name: "Crypto Growth", rateBps: 200, ratePeriod: "month", termValue: 1, termUnit: "months",
      minCents: 100_00, maxCents: 10_000_00, payoutFrequency: "monthly", isPopular: true, allowAutoReinvest: true,
    });
    const original = await user.as.query(api.investments.get, { investmentId });
    expect(original!.investment.terms.rateBps).toBe(140); // unchanged by the edit
    expect(original!.investment.expectedTotalEarningsCents).toBe(7_00);

    vi.setSystemTime(new Date(original!.investment.endAt + 1000));
    await runCrons(t);
    const old = await user.as.query(api.investments.get, { investmentId });
    expect(old!.investment.status).toBe("reinvested");
    const next = await user.as.query(api.investments.get, { investmentId: old!.investment.reinvestedIntoId! });
    expect(next!.investment).toMatchObject({ status: "active", principalCents: 500_00, planId: v2.planId, autoReinvest: true, reinvestedFromId: investmentId });
    expect(next!.investment.terms.rateBps).toBe(200);
    expect(await expectLedgerConsistent(t, user.userId)).toEqual({ available: 0, earnings: 7_00, invested: 500_00, pendingWithdrawal: 0 });
    const types = (await t.run((ctx) => ctx.db.query("ledgerEntries").collect())).map((e) => e.type);
    expect(types).toEqual(expect.arrayContaining(["maturity_release", "reinvest"]));
  });

  test("retired plan or principal outside limits → principal released with a reason", async () => {
    const { t, admin, planId, user } = await world({ termValue: 1, termUnit: "months" });
    await fund(t, user.userId, 500_00);
    const { investmentId } = await user.as.mutation(api.investments.create, { planId, amountCents: 500_00, autoReinvest: true });
    await admin.as.mutation(api.admin.plans.setStatus, { planId, status: "retired" });
    const inv = await user.as.query(api.investments.get, { investmentId });
    vi.setSystemTime(new Date(inv!.investment.endAt + 1000));
    await runCrons(t);
    expect((await user.as.query(api.investments.get, { investmentId }))?.investment.status).toBe("matured");
    expect(await expectLedgerConsistent(t, user.userId)).toEqual({ available: 500_00, earnings: 7_00, invested: 0, pendingWithdrawal: 0 });
    const note = (await t.run((ctx) => ctx.db.query("notifications").collect())).find((n) => n.kind === "investment.matured");
    expect(note?.body).toMatch(/no longer offered/);
  });

  test("auto-reinvest can't be toggled in the last 24 h", async () => {
    const { t, planId, user } = await world({ termValue: 1, termUnit: "months" });
    await fund(t, user.userId, 500_00);
    const { investmentId } = await user.as.mutation(api.investments.create, { planId, amountCents: 500_00, autoReinvest: true });
    await user.as.mutation(api.investments.setAutoReinvest, { investmentId, autoReinvest: false });
    const inv = await user.as.query(api.investments.get, { investmentId });
    vi.setSystemTime(new Date(inv!.investment.endAt - DAY / 2));
    await expect(user.as.mutation(api.investments.setAutoReinvest, { investmentId, autoReinvest: true })).rejects.toThrow(/last 24 hours/);
  });
});

describe("admin", () => {
  test("cancel returns principal, keeps paid earnings, stops payouts, audits", async () => {
    const { t, admin, planId, user } = await world();
    await fund(t, user.userId, 1_000_00);
    const { investmentId } = await user.as.mutation(api.investments.create, { planId, amountCents: 1_000_00, autoReinvest: true });
    vi.setSystemTime(new Date("2026-04-01T00:00:00Z")); // two monthly payouts due
    await runCrons(t);
    await expect(admin.as.mutation(api.admin.investments.cancel, { investmentId, reason: "short" })).rejects.toThrow(/at least 10/);
    await admin.as.mutation(api.admin.investments.cancel, { investmentId, reason: "Requested by compliance review." });
    expect(await expectLedgerConsistent(t, user.userId)).toEqual({ available: 1_000_00, earnings: 28_00, invested: 0, pendingWithdrawal: 0 });
    vi.setSystemTime(new Date("2027-06-01T00:00:00Z"));
    await runCrons(t);
    expect(await expectLedgerConsistent(t, user.userId)).toEqual({ available: 1_000_00, earnings: 28_00, invested: 0, pendingWithdrawal: 0 });
    await expect(admin.as.mutation(api.admin.investments.cancel, { investmentId, reason: "Second attempt here." })).rejects.toThrow(/already cancelled/);
    const actions = await t.run(async (ctx) => (await ctx.db.query("auditLogs").collect()).map((a) => a.action));
    expect(actions).toEqual(expect.arrayContaining(["plan.create", "investment.create", "investment.payout", "investment.cancel"]));
  });

  test("plan versioning: cosmetic edits patch in place; term edits create v+1 with history", async () => {
    const { admin, planId } = await world();
    const base = {
      service: "crypto" as const, tier: "Growth", name: "Crypto Growth", rateBps: 140, ratePeriod: "month" as const, termValue: 12, termUnit: "months" as const,
      minCents: 100_00, maxCents: 10_000_00, payoutFrequency: "monthly" as const, allowAutoReinvest: true,
    };
    expect(await admin.as.mutation(api.admin.plans.update, { planId, ...base, isPopular: false, description: "New copy" })).toEqual({ planId, version: 1, newVersion: false });
    const v2 = await admin.as.mutation(api.admin.plans.update, { planId, ...base, isPopular: false, description: "New copy", maxCents: 20_000_00 });
    expect(v2.version).toBe(2);
    const detail = await admin.as.query(api.admin.plans.get, { planId });
    expect(detail?.plan).toMatchObject({ version: 2, maxCents: 20_000_00, isPopular: false });
    expect(detail?.versions[0].changes).toEqual([{ field: "maxCents", from: "1000000", to: "2000000" }]);
    await expect(admin.as.mutation(api.admin.plans.update, { planId, ...base, isPopular: false, payoutFrequency: "monthly", termValue: 20, termUnit: "days" })).rejects.toThrow(/Monthly payouts/);
  });

  test("users only see latest active plans", async () => {
    const { admin, planId, user } = await world();
    expect((await user.as.query(api.plans.listActive, {})).plans).toHaveLength(1);
    await admin.as.mutation(api.admin.plans.setStatus, { planId, status: "hidden" });
    expect((await user.as.query(api.plans.listActive, {})).plans).toHaveLength(0);
    expect(await user.as.query(api.plans.get, { idOrSlug: planId })).toBeNull();
  });
});
