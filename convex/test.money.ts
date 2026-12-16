import type { Id } from "./_generated/dataModel";
import { api } from "./_generated/api";
import { signedInUser } from "./test.helpers";
import type { makeTest } from "./test.setup";
import { verifyLedger } from "./lib/ledger";
import { expect } from "vitest";

type T = ReturnType<typeof makeTest>;

/** Admin with 2FA satisfied on this session. */
export async function adminSession(t: T, email = "boss@merivergesolutions.com") {
  const admin = await signedInUser(t, { email, role: "admin", twoFactorEnabled: true });
  await t.run((ctx) =>
    ctx.db.insert("sessionFlags", { sessionId: admin.sessionId, userId: admin.userId, keepSignedIn: true, twoFactorVerifiedAt: 1, createdAt: 1 }),
  );
  return admin;
}

export const TRC20_ADDRESS = "TQ9uKx9fYb3n1yJ8Ww2v5d4q7sRm1aB2cD";
export const hash = (seed: string) => seed.repeat(64).slice(0, 64);

export async function makeWallet(t: T, admin: Awaited<ReturnType<typeof adminSession>>, over: Record<string, unknown> = {}) {
  return (await admin.as.mutation(api.admin.wallets.create, {
    coin: "USDT",
    networkKey: "trc20",
    address: TRC20_ADDRESS,
    minDepositCents: 2_000,
    minWithdrawalCents: 5_000,
    withdrawalFeeCents: 100,
    withdrawalsEnabled: true,
    isActive: true,
    ...over,
  })) as Id<"wallets">;
}

/** Σ ledger deltas == balances and every bucket ≥ 0 (docs/10 §4). */
export async function expectLedgerConsistent(t: T, userId: Id<"users">) {
  const check = await t.run((ctx) => verifyLedger(ctx, userId));
  expect(check.ok, JSON.stringify(check)).toBe(true);
  return check.actual;
}
