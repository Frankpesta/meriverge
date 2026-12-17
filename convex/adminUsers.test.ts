import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { api, internal } from "./_generated/api";
import { signedInUser } from "./test.helpers";
import { adminSession, expectLedgerConsistent, hash, makeWallet } from "./test.money";
import { makeTest } from "./test.setup";

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-05-04T09:00:00Z"));
});
afterEach(() => vi.useRealTimers());

async function setup() {
  const t = makeTest();
  const admin = await adminSession(t);
  const walletId = await makeWallet(t, admin);
  const user = await signedInUser(t, { email: "ada@example.com", kycStatus: "approved" });
  const d = await user.as.mutation(api.deposits.create, { walletId, claimedCents: 500_00, txHash: hash("a") });
  await admin.as.mutation(api.admin.payments.approveDeposit, { depositId: d.depositId, creditedCents: 500_00, confirmed: true });
  return { t, admin, user, walletId };
}

const ADJ = { bucket: "available" as const, direction: "credit" as const, amountCents: 25_00, reason: "Goodwill for a slow review", notifyUser: true };

describe("admin.users.adjustBalance", () => {
  test("requires a reason of at least 10 characters", async () => {
    const { admin, user } = await setup();
    await expect(admin.as.mutation(api.admin.users.adjustBalance, { ...ADJ, userId: user.userId, reason: "too short" })).rejects.toThrow(/at least 10/);
  });

  test("credit writes adjustment + ledger + audit with before/after; the user never sees the reason", async () => {
    const { t, admin, user } = await setup();
    const res = await admin.as.mutation(api.admin.users.adjustBalance, { ...ADJ, userId: user.userId, userFacingNote: "Thanks for your patience" });
    expect(res).toEqual({ ref: "ADJ-000001", afterCents: 525_00 });
    const { adj, entry, audit, notes } = await t.run(async (ctx) => ({
      adj: await ctx.db.query("adjustments").first(),
      entry: (await ctx.db.query("ledgerEntries").collect()).find((e) => e.type === "admin_credit"),
      audit: (await ctx.db.query("auditLogs").collect()).find((a) => a.action === "balance.adjust"),
      notes: await ctx.db.query("notifications").collect(),
    }));
    expect(adj).toMatchObject({ ref: "ADJ-000001", reason: "Goodwill for a slow review", amountCents: 25_00, adminId: admin.userId });
    expect(entry).toMatchObject({ ref: "ADJ-000001", dAvailable: 25_00, description: "Thanks for your patience", createdBy: admin.userId, adjustmentId: adj!._id });
    expect(audit).toMatchObject({ actorId: admin.userId, subjectUserId: user.userId, reason: "Goodwill for a slow review" });
    expect((audit!.before as { available: number }).available).toBe(500_00);
    expect((audit!.after as { available: number }).available).toBe(525_00);
    expect(notes.some((n) => n.kind === "balance_adjusted" && !n.body.includes("Goodwill"))).toBe(true);
    // The user's own views never include the internal reason.
    const mine = await user.as.query(api.transactions.get, { entryId: entry!._id });
    expect(JSON.stringify(mine)).not.toContain("Goodwill");
    const feed = await user.as.query(api.transactions.feed, { category: "adjustments", period: "all", page: 1, now: Date.now() });
    expect(JSON.stringify(feed)).not.toContain("Goodwill");
    // …but the admin ledger detail does.
    const adminView = await admin.as.query(api.admin.transactions.get, { entryId: entry!._id });
    expect(adminView?.adjustment).toMatchObject({ reason: "Goodwill for a slow review", notifyUser: true });
    await expectLedgerConsistent(t, user.userId);
  });

  test("a debit can't push a bucket below zero; earnings bucket works; notify off sends nothing", async () => {
    const { t, admin, user } = await setup();
    await expect(
      admin.as.mutation(api.admin.users.adjustBalance, { ...ADJ, userId: user.userId, bucket: "earnings", direction: "debit", amountCents: 1 }),
    ).rejects.toThrow(/below \$0.00/);
    await admin.as.mutation(api.admin.users.adjustBalance, { ...ADJ, userId: user.userId, direction: "debit", amountCents: 500_00, notifyUser: false });
    const b = await t.run((ctx) => ctx.db.query("balances").withIndex("by_user", (q) => q.eq("userId", user.userId)).unique());
    expect(b?.availableCents).toBe(0);
    const notes = await t.run((ctx) => ctx.db.query("notifications").collect());
    expect(notes.some((n) => n.kind === "balance_adjusted")).toBe(false);
    await expectLedgerConsistent(t, user.userId);
  });

  test("admins can't adjust themselves or other admins; non-admins can't call it", async () => {
    const { admin, user } = await setup();
    await expect(admin.as.mutation(api.admin.users.adjustBalance, { ...ADJ, userId: admin.userId })).rejects.toThrow(/own balance/);
    await expect(user.as.mutation(api.admin.users.adjustBalance, { ...ADJ, userId: user.userId })).rejects.toThrow(/access/);
  });
});

describe("account actions", () => {
  test("suspend blocks the user, hides or shows the reason, and unsuspend restores; both audited", async () => {
    const { t, admin, user } = await setup();
    await admin.as.mutation(api.admin.users.suspend, { userId: user.userId, reason: "Suspicious login pattern", showReasonToUser: false });
    await expect(user.as.query(api.dashboard.home, { now: Date.now() })).rejects.toThrow(/suspended/);
    const me = await user.as.query(api.users.me, {});
    expect(me?.suspendedReason).toBeUndefined();
    await expect(admin.as.mutation(api.admin.users.suspend, { userId: admin.userId, reason: "Testing self suspend", showReasonToUser: true })).rejects.toThrow(/own account/);
    await admin.as.mutation(api.admin.users.unsuspend, { userId: user.userId });
    await expect(user.as.query(api.dashboard.home, { now: Date.now() })).resolves.toBeTruthy();
    const actions = await t.run(async (ctx) => (await ctx.db.query("auditLogs").collect()).map((a) => a.action));
    expect(actions).toEqual(expect.arrayContaining(["user.suspend", "user.unsuspend"]));
  });

  test("reset 2FA clears secrets; promote needs the typed email and an empty account", async () => {
    const { t, admin, user } = await setup();
    await t.run((ctx) => ctx.db.patch("users", user.userId, { twoFactorEnabled: true, twoFactorSecretEnc: "x", twoFactorRecoveryHashes: ["h"] }));
    await admin.as.mutation(api.admin.users.resetTwoFactor, { userId: user.userId });
    const after = await t.run((ctx) => ctx.db.get("users", user.userId));
    expect(after).toMatchObject({ twoFactorEnabled: false });
    expect(after?.twoFactorSecretEnc).toBeUndefined();

    await expect(admin.as.mutation(api.admin.users.promoteToAdmin, { userId: user.userId, confirmEmail: "wrong@example.com" })).rejects.toThrow(/doesn't match/);
    await expect(admin.as.mutation(api.admin.users.promoteToAdmin, { userId: user.userId, confirmEmail: "ADA@example.com" })).rejects.toThrow(/holds funds/);
    const empty = await signedInUser(t, { email: "staff@example.com" });
    await admin.as.mutation(api.admin.users.promoteToAdmin, { userId: empty.userId, confirmEmail: "staff@example.com" });
    expect((await t.run((ctx) => ctx.db.get("users", empty.userId)))?.role).toBe("admin");
  });

  test("list filters and search", async () => {
    const { admin, user } = await setup();
    const all = await admin.as.query(api.admin.users.list, { filter: "all", paginationOpts: { numItems: 25, cursor: null } });
    expect(all.page.map((r) => r.email)).toEqual(expect.arrayContaining(["ada@example.com"]));
    const admins = await admin.as.query(api.admin.users.list, { filter: "admins", paginationOpts: { numItems: 25, cursor: null } });
    expect(admins.page.every((r) => r.role === "admin")).toBe(true);
    const counts = await admin.as.query(api.admin.users.counts, {});
    expect(counts.kyc_approved).toBeGreaterThanOrEqual(1);
    const prof = await admin.as.query(api.admin.users.get, { userId: user.userId, now: Date.now() });
    expect(prof?.balances.availableCents).toBe(500_00);
  });
});

describe("admin.settings.update", () => {
  test("validates, saves one section and audits the diff", async () => {
    const t = makeTest();
    const admin = await adminSession(t);
    await expect(admin.as.mutation(api.admin.settings.update, { section: { kind: "referrals", referralBps: 6000 } })).rejects.toThrow(/between 0% and 50%/);
    await expect(admin.as.mutation(api.admin.settings.update, { section: { kind: "notifications", adminNotifyEmail: "nope" } })).rejects.toThrow(/valid email/);
    await admin.as.mutation(api.admin.settings.update, { section: { kind: "maintenance", maintenanceMode: true, maintenanceMessage: "Back at 10:00 UTC" } });
    const s = await admin.as.query(api.admin.settings.get, {});
    expect(s).toMatchObject({ maintenanceMode: true, maintenanceMessage: "Back at 10:00 UTC", referralBps: 500 });
    const audit = await t.run(async (ctx) => (await ctx.db.query("auditLogs").collect()).find((a) => a.action === "settings.update"));
    expect(audit?.before).toEqual({ maintenanceMode: false, maintenanceMessage: undefined });
  });
});

describe("admin overview + global ledger", () => {
  test("overview totals reconcile with balances before and after a totals refresh", async () => {
    const { t, admin, user, walletId } = await setup();
    const sumBalances = async () =>
      t.run(async (ctx) => {
        const rows = await ctx.db.query("balances").collect();
        return {
          depositedCents: rows.reduce((s, b) => s + b.lifetimeDepositedCents, 0),
          withdrawnCents: rows.reduce((s, b) => s + b.lifetimeWithdrawnCents, 0),
          earningsCents: rows.reduce((s, b) => s + b.lifetimeEarningsCents, 0),
          aumCents: rows.reduce((s, b) => s + b.investedCents, 0),
        };
      });
    // No refresh yet: everything comes from ledger deltas.
    let o = await admin.as.query(api.admin.dashboard.overview, { now: Date.now(), rangeDays: 14 });
    expect(o.kpis).toMatchObject(await sumBalances());
    expect(o.kpis.users).toBe(1);

    await t.mutation(internal.admin.dashboard.refreshTotals, {});
    vi.setSystemTime(new Date("2026-05-04T10:00:00Z"));
    const d2 = await user.as.mutation(api.deposits.create, { walletId, claimedCents: 100_00, txHash: hash("b") });
    await admin.as.mutation(api.admin.payments.approveDeposit, { depositId: d2.depositId, creditedCents: 100_00, confirmed: true });
    o = await admin.as.query(api.admin.dashboard.overview, { now: Date.now(), rangeDays: 14 });
    expect(o.kpis).toMatchObject({ ...(await sumBalances()), depositedCents: 600_00 });
    expect(o.series).toHaveLength(14);
    expect(o.series.at(-1)?.depositsCents).toBe(600_00);
    expect(o.queues.deposits.count).toBe(0);

    // Snapshots: a day written by the cron is read back for that day.
    vi.setSystemTime(new Date("2026-05-05T00:10:00Z"));
    await t.mutation(internal.admin.dashboard.snapshotDay, { dayStartMs: Date.UTC(2026, 4, 4) });
    const snap = await t.run((ctx) => ctx.db.query("dailySnapshots").withIndex("by_day", (q) => q.eq("day", "2026-05-04")).unique());
    expect(snap).toMatchObject({ depositsCents: 600_00, newUsers: 1, aumCents: 0 });
    o = await admin.as.query(api.admin.dashboard.overview, { now: Date.now(), rangeDays: 14 });
    expect(o.series.at(-2)?.depositsCents).toBe(600_00);
  });

  test("global ledger filters and totals", async () => {
    const { admin, user } = await setup();
    await admin.as.mutation(api.admin.users.adjustBalance, { ...ADJ, userId: user.userId });
    const page = await admin.as.query(api.admin.transactions.list, { paginationOpts: { numItems: 25, cursor: null } });
    expect(page.page.map((e) => e.type)).toEqual(["admin_credit", "deposit"]);
    expect(page.page[0].createdBy).toBeTruthy();
    const deps = await admin.as.query(api.admin.transactions.totals, { type: "deposit" });
    expect(deps).toMatchObject({ count: 1, dAvailable: 500_00, capped: false });
    const small = await admin.as.query(api.admin.transactions.list, { maxCents: 100_00, paginationOpts: { numItems: 25, cursor: null } });
    expect(small.page.map((e) => e.ref)).toEqual(["ADJ-000001"]);
    const byRef = await admin.as.query(api.admin.transactions.list, { search: "adj-000001", paginationOpts: { numItems: 25, cursor: null } });
    expect(byRef.page).toHaveLength(1);
  });
});
