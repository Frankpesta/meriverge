import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { api, internal } from "./_generated/api";
import { postLedgerEntry } from "./lib/ledger";
import { signedInUser } from "./test.helpers";
import { adminSession, hash, makeWallet } from "./test.money";
import { makeTest } from "./test.setup";

const DAY = 86_400_000;
beforeEach(() => {
  vi.useFakeTimers();
  // convex-test's transaction clock is monotonic, so start before the earliest seeded event and only move forward.
  vi.setSystemTime(new Date("2026-02-01T10:00:00Z"));
});
afterEach(() => vi.useRealTimers());

async function seeded() {
  const t = makeTest();
  const admin = await adminSession(t);
  const walletId = await makeWallet(t, admin);
  const user = await signedInUser(t, { email: "ada@example.com", kycStatus: "approved" });
  const planId = await admin.as.mutation(api.admin.plans.create, {
    service: "metals", tier: "Gold", name: "Gold Reserve", rateBps: 100, ratePeriod: "month", termValue: 6, termUnit: "months",
    minCents: 100_00, maxCents: 100_000_00, payoutFrequency: "monthly", isPopular: false, allowAutoReinvest: false, status: "active",
  });
  // February: deposit approved via the real flow, then March activity.
  vi.setSystemTime(new Date("2026-02-10T10:00:00Z"));
  const d1 = await user.as.mutation(api.deposits.create, { walletId, claimedCents: 2_000_00, txHash: hash("1") });
  await admin.as.mutation(api.admin.payments.approveDeposit, { depositId: d1.depositId, creditedCents: 2_000_00, confirmed: true });
  vi.setSystemTime(new Date("2026-02-12T10:00:00Z"));
  const { investmentId } = await user.as.mutation(api.investments.create, { planId, amountCents: 1_000_00, autoReinvest: false });
  vi.setSystemTime(new Date("2026-03-13T10:00:00Z")); // after payout 1 (12 Mar)
  await t.mutation(internal.investments.processDuePayouts, {});
  await t.finishAllScheduledFunctions(vi.runAllTimers);
  // A pending deposit, a rejected one and a withdrawal.
  const pending = await user.as.mutation(api.deposits.create, { walletId, claimedCents: 300_00, txHash: hash("2") });
  const rej = await user.as.mutation(api.deposits.create, { walletId, claimedCents: 50_00, txHash: hash("3") });
  await admin.as.mutation(api.admin.payments.rejectDeposit, { depositId: rej.depositId, reason: "No matching transaction found." });
  const w = await user.as.mutation(internal.withdrawals.requestInternal, { walletId, destinationAddress: "TJRabPrwbZy45sbavfcjinPJC18kjpRTv8", amountCents: 200_00, twoFactorVerified: false });
  await admin.as.mutation(api.admin.payments.completeWithdrawal, { withdrawalId: w.withdrawalId, payoutTxHash: hash("4") });
  // Admin adjustment with an internal reason the user must never see.
  await admin.as.mutation(api.admin.payments.setDepositNote, { depositId: pending.depositId, note: "internal" });
  await t.run((ctx) =>
    postLedgerEntry(ctx, { userId: user.userId, type: "admin_credit", ref: "ADJ-000001", description: "Goodwill credit", dAvailable: 5_00 }),
  );
  vi.setSystemTime(new Date("2026-03-20T10:00:00Z"));
  return { t, user, investmentId };
}

describe("dashboard.home", () => {
  test("balances, month change, series, allocation and monthly earnings", async () => {
    const { user } = await seeded();
    const h = await user.as.query(api.dashboard.home, { now: Date.now() });
    // 2,000 deposited − 1,000 invested + 10 earnings − 200 withdrawn + 5 adjustment
    expect(h.balances).toMatchObject({
      investedCents: 1_000_00,
      earningsCents: 0, // earnings were used first by the withdrawal hold
      totalCents: 1_815_00,
      lifetimeEarningsCents: 10_00,
      earningsThisMonthCents: 10_00,
      activePlans: 1,
    });
    expect(h.balances.totalChangePct).toBeCloseTo(((1_815_00 - 2_000_00) / 2_000_00) * 100, 5);
    expect(h.series[0]).toEqual({ t: Date.UTC(2026, 1, 9), total: 0, invested: 0, available: 0, earned: 0 });
    expect(h.series[1].t).toBe(Date.UTC(2026, 1, 10));
    expect(h.series.at(-1)).toMatchObject({ t: Date.UTC(2026, 2, 20), total: 1_815_00, invested: 1_000_00, earned: 10_00 });
    expect(h.series.every((p, i) => i === 0 || p.t - h.series[i - 1].t === DAY)).toBe(true);
    expect(h.allocation).toEqual([{ service: "metals", cents: 1_000_00 }]);
    expect(h.monthlyEarnings[2].cents).toBe(10_00);
    expect(h.investments[0]).toMatchObject({ name: "Gold Reserve", paidEarningsCents: 10_00 });
    expect(h.recent).toHaveLength(5);
  });
});

describe("transactions.feed", () => {
  test("merges ledger + non-credited deposits, one row per withdrawal, filters and search", async () => {
    const { user } = await seeded();
    const now = Date.now();
    const all = await user.as.query(api.transactions.feed, { category: "all", period: "all", page: 1, now });
    const titles = all.rows.map((r) => `${r.title}:${r.status}`);
    expect(titles).toEqual(
      expect.arrayContaining(["Deposit:Deposited", "Deposit:Pending", "Deposit:Rejected", "Investment:Active", "Earnings:Credited", "Withdrawal:Completed", "Balance adjustment:Completed"]),
    );
    expect(all.rows.filter((r) => r.title === "Withdrawal")).toHaveLength(1);
    expect(all.rows.find((r) => r.title === "Withdrawal")?.amountCents).toBe(-200_00);
    expect(all.summary).toEqual({ depositedCents: 2_000_00, withdrawnCents: 200_00, earningsCents: 10_00, pendingCents: 300_00 });

    const deps = await user.as.query(api.transactions.feed, { category: "deposits", period: "all", page: 1, now });
    expect(deps.rows.every((r) => r.category === "deposits")).toBe(true);
    expect(deps.total).toBe(3);
    const recent = await user.as.query(api.transactions.feed, { category: "all", period: "30d", page: 1, now });
    expect(recent.rows.some((r) => r.title === "Deposit" && r.status === "Deposited")).toBe(false); // 10 Feb is > 30 days ago
    const byRef = await user.as.query(api.transactions.feed, { category: "all", period: "all", page: 1, now, search: "adj-000001" });
    expect(byRef.rows.map((r) => r.subtitle)).toEqual(["Goodwill credit"]);
  });

  test("entry detail shows before → after and is owner-only", async () => {
    const { t, user } = await seeded();
    const entry = await t.run(async (ctx) => (await ctx.db.query("ledgerEntries").collect()).find((e) => e.type === "earning")!);
    const d = await user.as.query(api.transactions.get, { entryId: entry._id });
    expect(d?.before.earnings).toBe(d!.after.earnings - 10_00);
    expect(d?.row).toMatchObject({ title: "Earnings", amountCents: 10_00 });
    const other = await signedInUser(t, { email: "o@example.com", kycStatus: "approved" });
    expect(await other.as.query(api.transactions.get, { entryId: entry._id })).toBeNull();
    expect(await user.as.query(api.transactions.get, { entryId: "not-an-id" })).toBeNull();
  });
});
