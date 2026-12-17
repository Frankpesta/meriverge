import { describe, expect, test } from "vitest";
import { api, internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { postLedgerEntry } from "./lib/ledger";
import { DEFAULT_SETTINGS } from "./lib/settings";
import { signedInUser } from "./test.helpers";
import { adminSession, expectLedgerConsistent, hash, makeWallet, TRC20_ADDRESS } from "./test.money";
import { makeTest } from "./test.setup";

type T = ReturnType<typeof makeTest>;
const DEST = "TJRabPrwbZy45sbavfcjinPJC18kjpRTv8";

async function world() {
  const t = makeTest();
  const admin = await adminSession(t);
  const walletId = await makeWallet(t, admin); // min withdrawal $50, fee $1
  const user = await signedInUser(t, { email: "ada@example.com", kycStatus: "approved" });
  return { t, admin, walletId, user };
}

async function fund(t: T, userId: Id<"users">, available: number, earnings: number) {
  await t.run(async (ctx) => {
    await postLedgerEntry(ctx, { userId, type: "deposit", ref: "DEP-T", description: "seed", dAvailable: available, lifetime: { deposited: available } });
    if (earnings) await postLedgerEntry(ctx, { userId, type: "earning", description: "seed", dEarnings: earnings, lifetime: { earnings } });
  });
}

const request = (u: Awaited<ReturnType<typeof signedInUser>>, walletId: Id<"wallets">, amountCents: number, extra: Partial<{ destinationAddress: string; twoFactorVerified: boolean }> = {}) =>
  u.as.mutation(internal.withdrawals.requestInternal, { walletId, destinationAddress: DEST, amountCents, twoFactorVerified: false, ...extra });

describe("withdrawals.request", () => {
  test("holds earnings first, then available; records fee and net", async () => {
    const { t, walletId, user } = await world();
    await fund(t, user.userId, 500_00, 300_00);
    const { withdrawalId, ref } = await request(user, walletId, 700_00);
    expect(ref).toBe("WDR-000001");
    expect(await expectLedgerConsistent(t, user.userId)).toEqual({ available: 100_00, earnings: 0, invested: 0, pendingWithdrawal: 700_00 });
    const w = await user.as.query(api.withdrawals.get, { withdrawalId });
    expect(w).toMatchObject({ status: "pending", amountCents: 700_00, feeCents: 1_00, netCents: 699_00 });
    const doc = await t.run((ctx) => ctx.db.get("withdrawals", withdrawalId));
    expect(doc).toMatchObject({ fromEarningsCents: 300_00, fromAvailableCents: 400_00 });
  });

  test("validates minimum, fee, address network, balance and pending cap", async () => {
    const { t, walletId, user } = await world();
    await fund(t, user.userId, 1_000_00, 0);
    await expect(request(user, walletId, 49_99)).rejects.toThrow(/minimum withdrawal/);
    await expect(request(user, walletId, 100_00, { destinationAddress: "0x7a3F00000000000000000000000000000000091c" })).rejects.toThrow(/valid Tron/);
    await expect(request(user, walletId, 1_000_01)).rejects.toThrow(/enough withdrawable/);
    for (let i = 0; i < 3; i++) await request(user, walletId, 100_00);
    await expect(request(user, walletId, 100_00)).rejects.toThrow(/3 withdrawals awaiting/);
    expect(await expectLedgerConsistent(t, user.userId)).toEqual({ available: 700_00, earnings: 0, invested: 0, pendingWithdrawal: 300_00 });
  });

  test("2FA: required when the user has it on, or when the admin setting requires it", async () => {
    const { t, walletId, user } = await world();
    await fund(t, user.userId, 500_00, 0);
    // User with 2FA on (session already verified) must still supply a verified code for withdrawals.
    await t.run(async (ctx) => {
      await ctx.db.patch("users", user.userId, { twoFactorEnabled: true });
      await ctx.db.insert("sessionFlags", { sessionId: user.sessionId, userId: user.userId, keepSignedIn: true, twoFactorVerifiedAt: 1, createdAt: 1 });
    });
    await expect(request(user, walletId, 100_00)).rejects.toThrow(/6-digit code/);
    await expect(request(user, walletId, 100_00, { twoFactorVerified: true })).resolves.toBeTruthy();

    // Setting on + user without 2FA → setup required.
    const bob = await signedInUser(t, { email: "bob@example.com", kycStatus: "approved" });
    await fund(t, bob.userId, 500_00, 0);
    await t.run((ctx) => ctx.db.insert("settings", { ...DEFAULT_SETTINGS, requireTwoFactorForWithdrawals: true }));
    await expect(request(bob, walletId, 100_00, { twoFactorVerified: true })).rejects.toThrow(/Set up two-factor/);
    const q = await bob.as.query(api.withdrawals.quote, {});
    expect(q).toMatchObject({ requires2fa: true, twoFactorSetupRequired: true });
  });

  test("blocked for unapproved users and during maintenance", async () => {
    const { t, walletId } = await world();
    const pending = await signedInUser(t, { email: "p@example.com", kycStatus: "pending" });
    await expect(request(pending, walletId, 100_00)).rejects.toThrow(/identity verification/);
    const ok = await signedInUser(t, { email: "ok@example.com", kycStatus: "approved" });
    await fund(t, ok.userId, 500_00, 0);
    await t.run((ctx) => ctx.db.insert("settings", { ...DEFAULT_SETTINGS, maintenanceMode: true, maintenanceMessage: "Paused" }));
    await expect(request(ok, walletId, 100_00)).rejects.toThrow(/Paused/);
  });
});

describe("withdrawal outcomes", () => {
  test("complete reduces pending only and adds lifetime withdrawn", async () => {
    const { t, admin, walletId, user } = await world();
    await fund(t, user.userId, 500_00, 200_00);
    const { withdrawalId } = await request(user, walletId, 300_00);
    await expect(admin.as.mutation(api.admin.payments.completeWithdrawal, { withdrawalId, payoutTxHash: "nothex" })).rejects.toThrow(/valid Tron/);
    await admin.as.mutation(api.admin.payments.completeWithdrawal, { withdrawalId, payoutTxHash: hash("e") });
    expect(await expectLedgerConsistent(t, user.userId)).toEqual({ available: 400_00, earnings: 0, invested: 0, pendingWithdrawal: 0 });
    const row = await t.run((ctx) => ctx.db.query("balances").withIndex("by_user", (q) => q.eq("userId", user.userId)).unique());
    expect(row?.lifetimeWithdrawnCents).toBe(300_00);
    expect((await user.as.query(api.withdrawals.get, { withdrawalId }))?.payoutTxHash).toBe(hash("e"));
    await expect(admin.as.mutation(api.admin.payments.rejectWithdrawal, { withdrawalId, reason: "Too late for this one." })).rejects.toThrow(/already completed/);
    await expect(user.as.mutation(api.withdrawals.cancel, { withdrawalId })).rejects.toThrow(/already completed/);
  });

  test("reject returns the full amount to available (with reason)", async () => {
    const { t, admin, walletId, user } = await world();
    await fund(t, user.userId, 100_00, 200_00);
    const { withdrawalId } = await request(user, walletId, 250_00);
    await expect(admin.as.mutation(api.admin.payments.rejectWithdrawal, { withdrawalId, reason: "short" })).rejects.toThrow(/at least 10/);
    await admin.as.mutation(api.admin.payments.rejectWithdrawal, { withdrawalId, reason: "Destination address doesn't match your verified wallet." });
    // Earnings that were held come back as available (docs/04 §7: "returned to available").
    expect(await expectLedgerConsistent(t, user.userId)).toEqual({ available: 300_00, earnings: 0, invested: 0, pendingWithdrawal: 0 });
    expect((await user.as.query(api.withdrawals.get, { withdrawalId }))?.rejectionReason).toMatch(/doesn't match/);
  });

  test("owner can cancel while pending; others can't see it", async () => {
    const { t, walletId, user } = await world();
    const other = await signedInUser(t, { email: "o@example.com", kycStatus: "approved" });
    await fund(t, user.userId, 300_00, 0);
    const { withdrawalId } = await request(user, walletId, 100_00);
    expect(await other.as.query(api.withdrawals.get, { withdrawalId })).toBeNull();
    await expect(other.as.mutation(api.withdrawals.cancel, { withdrawalId })).rejects.toThrow(/not found/);
    await user.as.mutation(api.withdrawals.cancel, { withdrawalId });
    expect(await expectLedgerConsistent(t, user.userId)).toEqual({ available: 300_00, earnings: 0, invested: 0, pendingWithdrawal: 0 });
    const actions = await t.run(async (ctx) => (await ctx.db.query("auditLogs").collect()).map((a) => a.action));
    expect(actions).toEqual(expect.arrayContaining(["withdrawal.request", "withdrawal.cancel"]));
  });

  test("quote lists each withdrawal-enabled coin/network once with fee and minimum", async () => {
    const { t, admin, user } = await world();
    await makeWallet(t, admin, { address: TRC20_ADDRESS.replace("TQ9u", "TQ9v") }); // same coin+network
    await makeWallet(t, admin, { coin: "ETH", networkKey: "erc20", address: "0x7a3F00000000000000000000000000000000091c", withdrawalsEnabled: false });
    await fund(t, user.userId, 50_00, 10_00);
    const q = await user.as.query(api.withdrawals.quote, {});
    expect(q.wallets).toHaveLength(1);
    expect(q.wallets[0]).toMatchObject({ coin: "USDT", minWithdrawalCents: 50_00, feeCents: 1_00 });
    expect(q).toMatchObject({ withdrawableCents: 60_00, pendingCents: 0, requires2fa: false });
  });
});
