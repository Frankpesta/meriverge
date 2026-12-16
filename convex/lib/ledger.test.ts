import { describe, expect, test } from "vitest";
import { makeTest } from "../test.setup";
import type { Id } from "../_generated/dataModel";
import { getBalanceRow, postLedgerEntry, splitAvailableFirst, splitEarningsFirst, verifyLedger } from "./ledger";

async function seedUser(t: ReturnType<typeof makeTest>): Promise<Id<"users">> {
  return await t.run(async (ctx) =>
    ctx.db.insert("users", { email: "ada@example.com", firstName: "Ada", role: "user", status: "active" }),
  );
}

describe("postLedgerEntry", () => {
  test("credits, snapshots `after`, bumps lifetime and creates the balance row", async () => {
    const t = makeTest();
    const userId = await seedUser(t);
    const result = await t.run(async (ctx) =>
      postLedgerEntry(ctx, {
        userId,
        type: "deposit",
        ref: "DEP-000001",
        description: "Deposit · USDT (TRC20)",
        dAvailable: 125_050,
        lifetime: { deposited: 125_050 },
      }),
    );
    expect(result.ref).toBe("DEP-000001");
    expect(result.after).toEqual({ available: 125_050, earnings: 0, invested: 0, pendingWithdrawal: 0 });
    const row = await t.run(async (ctx) => getBalanceRow(ctx, userId));
    expect(row?.availableCents).toBe(125_050);
    expect(row?.lifetimeDepositedCents).toBe(125_050);
  });

  test("refuses to push any bucket below zero and leaves balances untouched", async () => {
    const t = makeTest();
    const userId = await seedUser(t);
    await t.run(async (ctx) =>
      postLedgerEntry(ctx, { userId, type: "deposit", ref: "DEP-000001", description: "d", dAvailable: 1_000 }),
    );
    await expect(
      t.run(async (ctx) =>
        postLedgerEntry(ctx, { userId, type: "admin_debit", ref: "ADJ-000001", description: "x", dAvailable: -1_001 }),
      ),
    ).rejects.toThrow(/Insufficient funds/);
    const row = await t.run(async (ctx) => getBalanceRow(ctx, userId));
    expect(row?.availableCents).toBe(1_000);
  });

  test("rejects non-integer and all-zero deltas", async () => {
    const t = makeTest();
    const userId = await seedUser(t);
    await expect(
      t.run(async (ctx) =>
        postLedgerEntry(ctx, { userId, type: "deposit", ref: "DEP-1", description: "d", dAvailable: 10.5 }),
      ),
    ).rejects.toThrow(/whole number of cents/);
    await expect(
      t.run(async (ctx) => postLedgerEntry(ctx, { userId, type: "deposit", ref: "DEP-1", description: "d" })),
    ).rejects.toThrow(/non-zero/);
  });

  test("generates own refs by type and requires linked refs for linked types", async () => {
    const t = makeTest();
    const userId = await seedUser(t);
    const a = await t.run(async (ctx) =>
      postLedgerEntry(ctx, { userId, type: "earning", description: "e", dEarnings: 10 }),
    );
    const b = await t.run(async (ctx) =>
      postLedgerEntry(ctx, { userId, type: "earning", description: "e", dEarnings: 10 }),
    );
    expect(a.ref).toBe("ERN-000001");
    expect(b.ref).toBe("ERN-000002");
    await expect(
      t.run(async (ctx) => postLedgerEntry(ctx, { userId, type: "deposit", description: "d", dAvailable: 1 })),
    ).rejects.toThrow(/must reuse/);
  });

  test("verifyLedger: Σ deltas equals balances after a mixed sequence", async () => {
    const t = makeTest();
    const userId = await seedUser(t);
    await t.run(async (ctx) => {
      await postLedgerEntry(ctx, { userId, type: "deposit", ref: "DEP-1", description: "d", dAvailable: 50_000 });
      await postLedgerEntry(ctx, { userId, type: "investment", ref: "INV-1", description: "i", dAvailable: -30_000, dInvested: 30_000 });
      await postLedgerEntry(ctx, { userId, type: "earning", description: "e", dEarnings: 1_234 });
      await postLedgerEntry(ctx, { userId, type: "withdrawal_hold", ref: "WDR-1", description: "w", dEarnings: -1_234, dAvailable: -766, dPendingWithdrawal: 2_000 });
      await postLedgerEntry(ctx, { userId, type: "withdrawal_complete", ref: "WDR-1", description: "w", dPendingWithdrawal: -2_000 });
    });
    const check = await t.run(async (ctx) => verifyLedger(ctx, userId));
    expect(check.ok).toBe(true);
    expect(check.actual).toEqual({ available: 19_234, earnings: 0, invested: 30_000, pendingWithdrawal: 0 });
  });
});

describe("spend splits", () => {
  test("investments spend available first", () => {
    expect(splitAvailableFirst(700, { availableCents: 500, earningsCents: 300 })).toEqual({ fromAvailable: 500, fromEarnings: 200 });
  });
  test("withdrawals hold earnings first", () => {
    expect(splitEarningsFirst(700, { availableCents: 500, earningsCents: 300 })).toEqual({ fromAvailable: 400, fromEarnings: 300 });
  });
  test("cannot exceed withdrawable", () => {
    expect(() => splitEarningsFirst(801, { availableCents: 500, earningsCents: 300 })).toThrow();
  });
});
