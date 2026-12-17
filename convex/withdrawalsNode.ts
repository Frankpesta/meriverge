"use node";

import { v } from "convex/values";
import { internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { action, env, type ActionCtx } from "./_generated/server";
import { fail } from "./lib/errors";
import { decryptSecret, verifyTotp } from "./lib/totp";

// withdrawals.request (D7): verify TOTP in the Node runtime, then do all money work in one internal mutation
// that re-runs every guard (requireApprovedUser, maintenance, 2FA requirement, limits, ledger).

type Actor = { requires2fa: boolean; setupRequired: boolean; secretEnc?: string; lastTimeStep?: number };

function requireWithdrawalActor(ctx: ActionCtx): Promise<Actor> {
  return ctx.runQuery(internal.withdrawals.requestActor, {});
}

export const request = action({
  args: {
    walletId: v.id("wallets"),
    destinationAddress: v.string(),
    amountCents: v.number(),
    totpCode: v.optional(v.string()),
  },
  returns: v.object({ withdrawalId: v.id("withdrawals"), ref: v.string() }),
  handler: async (ctx, args): Promise<{ withdrawalId: Id<"withdrawals">; ref: string }> => {
    const actor = await requireWithdrawalActor(ctx);
    if (actor.setupRequired) fail("TWO_FACTOR_SETUP_REQUIRED", "Set up two-factor authentication before withdrawing.");
    let verified = false;
    let timeStep: number | undefined;
    if (actor.requires2fa) {
      if (!args.totpCode || !actor.secretEnc) fail("TWO_FACTOR_INVALID", "Enter the 6-digit code from your authenticator app.");
      await ctx.runMutation(internal.twoFactor.consumeAttempt, {});
      const res = await verifyTotp(decryptSecret(actor.secretEnc, env.TOTP_ENCRYPTION_KEY), args.totpCode, actor.lastTimeStep);
      if (!res.valid) fail("TWO_FACTOR_INVALID", "That code didn't work. Try the newest code in your app.");
      verified = true;
      timeStep = res.timeStep;
    }
    return await ctx.runMutation(internal.withdrawals.requestInternal, {
      walletId: args.walletId,
      destinationAddress: args.destinationAddress,
      amountCents: args.amountCents,
      twoFactorVerified: verified,
      timeStep,
    });
  },
});
