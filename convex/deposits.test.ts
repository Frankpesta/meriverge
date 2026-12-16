import { describe, expect, test } from "vitest";
import { api } from "./_generated/api";
import { signedInUser } from "./test.helpers";
import { adminSession, expectLedgerConsistent, hash, makeWallet } from "./test.money";
import { makeTest } from "./test.setup";

async function setup() {
  const t = makeTest();
  const admin = await adminSession(t);
  const walletId = await makeWallet(t, admin);
  const ada = await signedInUser(t, { email: "ada@example.com", kycStatus: "approved" });
  return { t, admin, walletId, ada };
}

describe("deposits.create", () => {
  test("creates a pending deposit with a DEP ref and no balance effect", async () => {
    const { t, walletId, ada } = await setup();
    const res = await ada.as.mutation(api.deposits.create, { walletId, claimedCents: 250_050, txHash: hash("a") });
    expect(res.ref).toBe("DEP-000001");
    const d = await ada.as.query(api.deposits.get, { depositId: res.depositId });
    expect(d?.deposit).toMatchObject({ status: "pending", claimedCents: 250_050, coin: "USDT", network: "Tron (TRC20)" });
    expect(JSON.stringify(d)).not.toContain("adminNote");
    expect(await expectLedgerConsistent(t, ada.userId)).toBeNull(); // no balance row touched yet
  });

  test("validates minimum, hash format, KYC and maintenance", async () => {
    const { t, walletId, ada } = await setup();
    await expect(ada.as.mutation(api.deposits.create, { walletId, claimedCents: 1_999, txHash: hash("a") })).rejects.toThrow(/minimum deposit/);
    await expect(ada.as.mutation(api.deposits.create, { walletId, claimedCents: 5_000, txHash: "0xnothex" })).rejects.toThrow(/transaction hash/);
    await expect(ada.as.mutation(api.deposits.create, { walletId, claimedCents: 50.5, txHash: hash("a") })).rejects.toThrow(/whole number of cents/);
    const unverified = await signedInUser(t, { email: "new@example.com" });
    await expect(unverified.as.mutation(api.deposits.create, { walletId, claimedCents: 5_000, txHash: hash("b") })).rejects.toThrow(/identity verification/);
    await t.run(async (ctx) => {
      const { DEFAULT_SETTINGS } = await import("./lib/settings");
      await ctx.db.insert("settings", { ...DEFAULT_SETTINGS, maintenanceMode: true, maintenanceMessage: "Back soon" });
    });
    await expect(ada.as.mutation(api.deposits.create, { walletId, claimedCents: 5_000, txHash: hash("c") })).rejects.toThrow(/Back soon/);
  });

  test("a tx hash is single-use platform-wide (D11)", async () => {
    const { t, walletId, ada } = await setup();
    const bob = await signedInUser(t, { email: "bob@example.com", kycStatus: "approved" });
    const first = await ada.as.mutation(api.deposits.create, { walletId, claimedCents: 5_000, txHash: hash("d") });
    // Same hash, different case, other user → used.
    await expect(bob.as.mutation(api.deposits.create, { walletId, claimedCents: 5_000, txHash: hash("D") })).rejects.toThrow(/already been submitted/);
    // Same user, still pending → used.
    await expect(ada.as.mutation(api.deposits.create, { walletId, claimedCents: 5_000, txHash: hash("d") })).rejects.toThrow(/already been submitted/);
    // After the owner cancels, only the owner may reuse it.
    await ada.as.mutation(api.deposits.cancel, { depositId: first.depositId });
    await expect(bob.as.mutation(api.deposits.create, { walletId, claimedCents: 5_000, txHash: hash("d") })).rejects.toThrow(/already been submitted/);
    await expect(ada.as.mutation(api.deposits.create, { walletId, claimedCents: 5_000, txHash: hash("d") })).resolves.toBeTruthy();
  });

  test("max 5 pending; owner-only cancel; inactive wallets refused", async () => {
    const { t, admin, walletId, ada } = await setup();
    for (let i = 0; i < 5; i++) await ada.as.mutation(api.deposits.create, { walletId, claimedCents: 5_000, txHash: hash(String(i)) });
    await expect(ada.as.mutation(api.deposits.create, { walletId, claimedCents: 5_000, txHash: hash("9") })).rejects.toThrow(/5 deposits awaiting/);
    const bob = await signedInUser(t, { email: "bob@example.com", kycStatus: "approved" });
    const [one] = await ada.as.query(api.deposits.recent, {});
    await expect(bob.as.mutation(api.deposits.cancel, { depositId: one.id })).rejects.toThrow(/not found/);
    expect(await bob.as.query(api.deposits.get, { depositId: one.id })).toBeNull();
    await admin.as.mutation(api.admin.wallets.toggleActive, { walletId, isActive: false });
    await expect(bob.as.mutation(api.deposits.create, { walletId, claimedCents: 5_000, txHash: hash("e") })).rejects.toThrow(/no longer available/);
  });
});

describe("admin deposit review", () => {
  test("approve credits exactly the confirmed cents, once", async () => {
    const { t, admin, walletId, ada } = await setup();
    const { depositId } = await ada.as.mutation(api.deposits.create, { walletId, claimedCents: 250_000, txHash: hash("f") });
    await expect(admin.as.mutation(api.admin.payments.approveDeposit, { depositId, creditedCents: 249_537, confirmed: false })).rejects.toThrow(/Confirm the funds/);
    const res = await admin.as.mutation(api.admin.payments.approveDeposit, { depositId, creditedCents: 249_537, confirmed: true });
    expect(res.ledgerRef).toBe("DEP-000001");
    await expect(admin.as.mutation(api.admin.payments.approveDeposit, { depositId, creditedCents: 249_537, confirmed: true })).rejects.toThrow(/already deposited/);
    await expect(admin.as.mutation(api.admin.payments.rejectDeposit, { depositId, reason: "Too late to reject this." })).rejects.toThrow(/already deposited/);
    const bal = await expectLedgerConsistent(t, ada.userId);
    expect(bal).toEqual({ available: 249_537, earnings: 0, invested: 0, pendingWithdrawal: 0 });
    const row = await t.run((ctx) => ctx.db.query("balances").withIndex("by_user", (q) => q.eq("userId", ada.userId)).unique());
    expect(row?.lifetimeDepositedCents).toBe(249_537);
    const audits = await t.run(async (ctx) => (await ctx.db.query("auditLogs").collect()).map((a) => a.action));
    expect(audits).toContain("deposit.approve");
  });

  test("reject needs a reason and never touches balances", async () => {
    const { t, admin, walletId, ada } = await setup();
    const { depositId } = await ada.as.mutation(api.deposits.create, { walletId, claimedCents: 10_000, txHash: hash("1") });
    await expect(admin.as.mutation(api.admin.payments.rejectDeposit, { depositId, reason: "no" })).rejects.toThrow(/at least 10/);
    await admin.as.mutation(api.admin.payments.rejectDeposit, { depositId, reason: "Funds never arrived in our wallet." });
    expect((await ada.as.query(api.deposits.get, { depositId }))?.deposit.status).toBe("rejected");
    expect(await expectLedgerConsistent(t, ada.userId)).toBeNull();
    await expect(ada.as.mutation(api.deposits.cancel, { depositId })).rejects.toThrow(/already rejected/);
  });

  test("non-admins can't approve", async () => {
    const { walletId, ada } = await setup();
    const { depositId } = await ada.as.mutation(api.deposits.create, { walletId, claimedCents: 10_000, txHash: hash("2") });
    await expect(ada.as.mutation(api.admin.payments.approveDeposit, { depositId, creditedCents: 10_000, confirmed: true })).rejects.toThrow(/access/);
  });
});

describe("referral rewards", () => {
  async function referredPair(t: ReturnType<typeof makeTest>) {
    const referrer = await signedInUser(t, { email: "ref@example.com", kycStatus: "approved" });
    const friend = await signedInUser(t, { email: "friend@example.com", kycStatus: "approved" });
    await t.run((ctx) => ctx.db.patch("users", friend.userId, { referredBy: referrer.userId, firstName: "Tunde", lastName: "Bello" }));
    return { referrer, friend };
  }

  test("pays referralBps of the first deposited deposit, once, rounding down", async () => {
    const { t, admin, walletId } = await setup();
    const { referrer, friend } = await referredPair(t);
    // First deposit rejected → no reward.
    const a = await friend.as.mutation(api.deposits.create, { walletId, claimedCents: 10_000, txHash: hash("3") });
    await admin.as.mutation(api.admin.payments.rejectDeposit, { depositId: a.depositId, reason: "Wrong network used here." });
    // Next deposit approved → 5% of 12,345 = 617 (floor of 617.25).
    const b = await friend.as.mutation(api.deposits.create, { walletId, claimedCents: 12_345, txHash: hash("4") });
    const res = await admin.as.mutation(api.admin.payments.approveDeposit, { depositId: b.depositId, creditedCents: 12_345, confirmed: true });
    expect(res.referralCents).toBe(617);
    // A later deposit pays nothing more.
    const c = await friend.as.mutation(api.deposits.create, { walletId, claimedCents: 50_000, txHash: hash("5") });
    expect((await admin.as.mutation(api.admin.payments.approveDeposit, { depositId: c.depositId, creditedCents: 50_000, confirmed: true })).referralCents).toBe(0);

    expect(await expectLedgerConsistent(t, referrer.userId)).toEqual({ available: 617, earnings: 0, invested: 0, pendingWithdrawal: 0 });
    await expectLedgerConsistent(t, friend.userId);
    const mine = await referrer.as.query(api.referrals.mine, {});
    expect(mine.stats).toEqual({ invited: 1, firstDeposits: 1, rewardsCents: 617, awaiting: 0 });
    expect(mine.people[0]).toMatchObject({ name: "Tunde B.", status: "rewarded", rewardCents: 617 });
    const entries = await t.run((ctx) => ctx.db.query("ledgerEntries").withIndex("by_user_time", (q) => q.eq("userId", referrer.userId)).collect());
    expect(entries.map((e) => e.ref)).toEqual(["REF-000001"]);
  });

  test("no reward for suspended referrers, and the rate follows settings", async () => {
    const { t, admin, walletId } = await setup();
    const { referrer, friend } = await referredPair(t);
    await admin.as.mutation(api.admin.settings.updateReferral, { referralBps: 1000 });
    await t.run((ctx) => ctx.db.patch("users", referrer.userId, { status: "suspended" }));
    const d = await friend.as.mutation(api.deposits.create, { walletId, claimedCents: 10_000, txHash: hash("6") });
    expect((await admin.as.mutation(api.admin.payments.approveDeposit, { depositId: d.depositId, creditedCents: 10_000, confirmed: true })).referralCents).toBe(0);
  });
});

describe("admin wallets", () => {
  test("address validated per network; fee below minimum withdrawal", async () => {
    const t = makeTest();
    const admin = await adminSession(t);
    await expect(makeWallet(t, admin, { address: "0x7a3F00000000000000000000000000000000091c" })).rejects.toThrow(/valid Tron/);
    await expect(makeWallet(t, admin, { withdrawalFeeCents: 5_000 })).rejects.toThrow(/fee must be lower/);
    await expect(makeWallet(t, admin, { networkKey: "dogecoin" })).rejects.toThrow(/supported network/);
  });

  test("pending deposits block delete and address change", async () => {
    const { t, admin, walletId, ada } = await setup();
    const { depositId } = await ada.as.mutation(api.deposits.create, { walletId, claimedCents: 10_000, txHash: hash("7") });
    await expect(admin.as.mutation(api.admin.wallets.remove, { walletId })).rejects.toThrow(/pending deposits/);
    await expect(
      admin.as.mutation(api.admin.wallets.update, {
        walletId,
        coin: "USDT",
        networkKey: "trc20",
        address: "TJRabPrwbZy45sbavfcjinPJC18kjpRTv8",
        minDepositCents: 2_000,
        minWithdrawalCents: 5_000,
        withdrawalFeeCents: 100,
        withdrawalsEnabled: true,
        isActive: true,
      }),
    ).rejects.toThrow(/pending deposits/);
    await admin.as.mutation(api.admin.payments.rejectDeposit, { depositId, reason: "Test cleanup rejection." });
    await admin.as.mutation(api.admin.wallets.remove, { walletId });
    expect(await ada.as.query(api.wallets.listActive, {})).toEqual([]);
    const audits = await t.run(async (ctx) => (await ctx.db.query("auditLogs").collect()).map((a) => a.action));
    expect(audits).toEqual(expect.arrayContaining(["wallet.create", "wallet.delete"]));
  });

  test("users never see internal wallet labels", async () => {
    const { t, admin, ada } = await setup();
    await makeWallet(t, admin, { label: "Treasury hot wallet 2", address: "TJRabPrwbZy45sbavfcjinPJC18kjpRTv8" });
    expect(JSON.stringify(await ada.as.query(api.wallets.listActive, {}))).not.toContain("Treasury");
  });
});
