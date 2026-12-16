"use node";

import { v } from "convex/values";
import QRCode from "qrcode";
import { internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { action, env, type ActionCtx } from "./_generated/server";
import { fail } from "./lib/errors";
import {
  constantTimeIncludes,
  decryptSecret,
  encryptSecret,
  hashRecoveryCode,
  newRecoveryCodes,
  newTotpSecret,
  totpUri,
  verifyTotp,
} from "./lib/totp";

// Public 2FA actions (D7). Each starts by loading the caller through an internal query that runs requireUser.

type Actor = {
  userId: Id<"users">;
  email: string;
  enabled: boolean;
  secretEnc?: string;
  pendingEnc?: string;
  recoveryHashes: string[];
  lastTimeStep?: number;
};

function requireTwoFactorActor(ctx: ActionCtx, purpose: "setup" | "challenge" | "manage"): Promise<Actor> {
  return ctx.runQuery(internal.twoFactor.actorSecrets, { purpose });
}

/** Step 1: generate a pending secret; returns the QR (data URL) and manual key once. */
export const beginSetup = action({
  args: {},
  returns: v.object({ qrDataUrl: v.string(), manualKey: v.string() }),
  handler: async (ctx) => {
    const actor = await requireTwoFactorActor(ctx, "setup");
    if (actor.enabled) fail("INVALID_STATE", "Two-factor authentication is already on.");
    const secret = newTotpSecret();
    await ctx.runMutation(internal.twoFactor.storePending, {
      pendingEnc: encryptSecret(secret, env.TOTP_ENCRYPTION_KEY),
    });
    const qrDataUrl = await QRCode.toDataURL(totpUri(secret, actor.email), {
      margin: 1,
      width: 240,
      color: { dark: "#07080C", light: "#FFFFFF" },
    });
    return { qrDataUrl, manualKey: secret };
  },
});

/** Step 2: confirm with a code; returns the 8 recovery codes (shown once). */
export const confirmSetup = action({
  args: { code: v.string() },
  returns: v.object({ recoveryCodes: v.array(v.string()) }),
  handler: async (ctx, args) => {
    const actor = await requireTwoFactorActor(ctx, "setup");
    if (actor.enabled) fail("INVALID_STATE", "Two-factor authentication is already on.");
    if (!actor.pendingEnc) fail("INVALID_STATE", "Start two-factor setup again.");
    await ctx.runMutation(internal.twoFactor.consumeAttempt, {});
    const result = await verifyTotp(decryptSecret(actor.pendingEnc, env.TOTP_ENCRYPTION_KEY), args.code);
    if (!result.valid || result.timeStep === undefined) {
      fail("TWO_FACTOR_INVALID", "That code didn't match. Check the time on your phone and try again.");
    }
    const recoveryCodes = newRecoveryCodes();
    await ctx.runMutation(internal.twoFactor.enable, {
      recoveryHashes: recoveryCodes.map(hashRecoveryCode),
      timeStep: result.timeStep,
    });
    return { recoveryCodes };
  },
});

/** Turn 2FA off — requires a current authenticator code. */
export const disable = action({
  args: { code: v.string() },
  returns: v.null(),
  handler: async (ctx, args) => {
    const actor = await requireTwoFactorActor(ctx, "manage");
    if (!actor.enabled || !actor.secretEnc) fail("INVALID_STATE", "Two-factor authentication is already off.");
    await ctx.runMutation(internal.twoFactor.consumeAttempt, {});
    const result = await verifyTotp(decryptSecret(actor.secretEnc, env.TOTP_ENCRYPTION_KEY), args.code, actor.lastTimeStep);
    if (!result.valid) fail("TWO_FACTOR_INVALID", "That code didn't work. Try the newest code in your app.");
    await ctx.runMutation(internal.twoFactor.disable, { timeStep: result.timeStep });
    return null;
  },
});

/** Sign-in challenge (/two-factor): a 6-digit TOTP or a recovery code. */
export const verifySession = action({
  args: { code: v.string(), kind: v.union(v.literal("totp"), v.literal("recovery")) },
  returns: v.object({ recoveryCodesRemaining: v.number() }),
  handler: async (ctx, args): Promise<{ recoveryCodesRemaining: number }> => {
    const actor = await requireTwoFactorActor(ctx, "challenge");
    if (!actor.enabled || !actor.secretEnc) fail("INVALID_STATE", "Two-factor authentication isn't on for this account.");
    await ctx.runMutation(internal.twoFactor.consumeAttempt, {});

    if (args.kind === "recovery") {
      const match = constantTimeIncludes(actor.recoveryHashes, hashRecoveryCode(args.code));
      if (match === null) fail("TWO_FACTOR_INVALID", "That recovery code isn't valid or was already used.");
      return await ctx.runMutation(internal.twoFactor.completeChallenge, { usedRecoveryHash: match });
    }

    const result = await verifyTotp(decryptSecret(actor.secretEnc, env.TOTP_ENCRYPTION_KEY), args.code, actor.lastTimeStep);
    if (!result.valid) fail("TWO_FACTOR_INVALID", "That code didn't work. Try the newest code in your app.");
    return await ctx.runMutation(internal.twoFactor.completeChallenge, { timeStep: result.timeStep });
  },
});
