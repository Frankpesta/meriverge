import Resend from "@auth/core/providers/resend";
import { Password } from "@convex-dev/auth/providers/Password";
import { convexAuth, type GenericActionCtxWithAuthConfig } from "@convex-dev/auth/server";
import type { GenericActionCtx, GenericMutationCtx } from "convex/server";
import { ConvexError, type Value } from "convex/values";
import { internal } from "./_generated/api";
import type { DataModel, Id } from "./_generated/dataModel";
import { env, type MutationCtx } from "./_generated/server";
import { writeAudit } from "./lib/audit";
import { fail } from "./lib/errors";
import { ensureBalanceRow } from "./lib/ledger";
import { passwordProblem } from "./lib/password";
import { newReferralCode, nextPublicRef } from "./lib/refs";
import { verifyTurnstile } from "./lib/turnstile";
import { buildSearchText, normaliseEmail, parseSignUpProfile } from "./lib/users";

// Convex Auth v1 (docs/DECISIONS.md D2): Password + email OTP verification + OTP password reset.
// Branded emails are rendered by internal.emails.send.sendAuthCode (React Email, docs/09-emails.md).

const OTP_MINUTES = 15;

function sixDigitCode(): string {
  const bytes = new Uint32Array(1);
  crypto.getRandomValues(bytes);
  return String(bytes[0] % 1_000_000).padStart(6, "0");
}

function otpProvider(id: "email-otp" | "reset-otp") {
  return Resend({
    id,
    apiKey: "unused", // emails are sent by our own action, not the provider
    maxAge: OTP_MINUTES * 60,
    async generateVerificationToken() {
      return sixDigitCode();
    },
    // Convex Auth passes the action ctx as the second argument.
    async sendVerificationRequest({ identifier, token }, ctx?: unknown) {
      const actionCtx = ctx as GenericActionCtx<DataModel>;
      await actionCtx.runAction(internal.emails.send.sendAuthCode, {
        to: identifier,
        code: token,
        purpose: id === "email-otp" ? "verify" : "reset",
      });
    },
  });
}

const PasswordWithOtp = Password<DataModel>({
  verify: otpProvider("email-otp"),
  reset: otpProvider("reset-otp"),
  validatePasswordRequirements(password) {
    const problem = passwordProblem(password);
    if (problem !== null) fail("VALIDATION", problem);
  },
  profile(params) {
    if (params.flow === "signUp") return parseSignUpProfile(params);
    return { email: normaliseEmail(params.email) };
  },
});

/** Turnstile on the public auth forms (sign-up, sign-in, forgot password). Code-entry steps are OTP-gated. */
const CAPTCHA_FLOWS = new Set(["signUp", "signIn", "reset"]);

const MeriPassword = {
  ...PasswordWithOtp,
  async authorize(params: Record<string, Value | undefined>, ctx: GenericActionCtxWithAuthConfig<DataModel>) {
    if (typeof params.flow === "string" && CAPTCHA_FLOWS.has(params.flow)) {
      await verifyTurnstile(env.TURNSTILE_SECRET_KEY, params.turnstileToken, { expectedAction: params.flow });
    }
    // The base authorize expects the provider's own params shape.
    return await (PasswordWithOtp as unknown as { authorize: typeof MeriPassword.authorize }).authorize(params, ctx);
  },
} as typeof PasswordWithOtp;

function adminEmails(): Set<string> {
  return new Set(
    (env.ADMIN_EMAILS ?? "")
      .split(",")
      .map((e) => e.trim().toLowerCase())
      .filter(Boolean),
  );
}

export const { auth, signIn, signOut, store, isAuthenticated } = convexAuth({
  providers: [MeriPassword],
  session: { totalDurationMs: 30 * 24 * 60 * 60 * 1000, inactiveDurationMs: 30 * 24 * 60 * 60 * 1000 },
  signIn: { maxFailedAttempsPerHour: 10 },
  callbacks: {
    // Full control of the users row: Meriverge defaults, referral resolution, admin seeding, audit.
    async createOrUpdateUser(rawCtx: GenericMutationCtx<DataModel>, args) {
      const ctx = rawCtx as unknown as MutationCtx;
      const profile = args.profile as Record<string, unknown>;

      if (args.existingUserId !== null) {
        const userId = args.existingUserId as Id<"users">;
        if (profile.emailVerified === true) await onEmailVerified(ctx, userId);
        // The reset provider only reaches here after a valid reset code (password is set right after).
        if (args.provider.id === "reset-otp") await onPasswordReset(ctx, userId);
        return userId;
      }

      // Only the Password sign-up flow may create users.
      if (args.type !== "credentials") {
        throw new ConvexError({ code: "FORBIDDEN", message: "Accounts can only be created by signing up." });
      }
      return await createMeriUser(ctx, profile);
    },
  },
});

export async function createMeriUser(ctx: MutationCtx, profile: Record<string, unknown>): Promise<Id<"users">> {
  const email = normaliseEmail(profile.email);
  const firstName = String(profile.firstName ?? "");
  const lastName = String(profile.lastName ?? "");
  const isAdmin = adminEmails().has(email);

  let referredBy: Id<"users"> | undefined;
  const code = typeof profile.referralCode === "string" ? profile.referralCode.trim().toUpperCase() : "";
  if (code) {
    const referrer = await ctx.db
      .query("users")
      .withIndex("by_referralCode", (q) => q.eq("referralCode", code))
      .unique();
    // Ignore invalid, suspended or admin referrers silently (docs/04 §10).
    if (referrer !== null && referrer.status !== "suspended" && referrer.role !== "admin") {
      referredBy = referrer._id;
    }
  }

  const publicRef = await nextPublicRef(ctx);
  const userId = await ctx.db.insert("users", {
    email,
    name: `${firstName} ${lastName}`.trim(),
    firstName,
    lastName,
    phone: typeof profile.phone === "string" ? profile.phone : undefined,
    country: typeof profile.country === "string" ? profile.country : undefined,
    role: isAdmin ? "admin" : "user",
    status: "active",
    kycStatus: "not_submitted",
    referralCode: await newReferralCode(ctx),
    referredBy,
    twoFactorEnabled: false,
    emailPrefs: { earnings: true, announcements: true },
    publicRef,
    searchText: buildSearchText({ firstName, lastName, email, publicRef }),
  });
  if (!isAdmin) await ensureBalanceRow(ctx, userId);

  await writeAudit(ctx, {
    actorId: userId,
    actorRole: "user",
    action: "user.signup",
    targetTable: "users",
    targetId: userId,
    subjectUserId: userId,
    meta: { referredBy, country: profile.country },
  });
  if (isAdmin) {
    await writeAudit(ctx, {
      actorRole: "system",
      action: "user.promote_admin",
      targetTable: "users",
      targetId: userId,
      subjectUserId: userId,
      reason: "Listed in ADMIN_EMAILS",
    });
  }
  return userId;
}

async function onPasswordReset(ctx: MutationCtx, userId: Id<"users">): Promise<void> {
  const user = await ctx.db.get("users", userId);
  if (user === null) return;
  await writeAudit(ctx, {
    actorId: userId,
    actorRole: user.role === "admin" ? "admin" : "user",
    action: "user.password_reset",
    targetTable: "users",
    targetId: userId,
    subjectUserId: userId,
  });
  if (user.email) {
    await ctx.scheduler.runAfter(0, internal.emails.send.sendTemplate, {
      to: user.email,
      userId,
      template: "security.password_changed",
      props: { firstName: user.firstName ?? "", whenMs: Date.now() },
    });
  }
}

/** First verification: stamp the time and send account.welcome once. */
async function onEmailVerified(ctx: MutationCtx, userId: Id<"users">): Promise<void> {
  const user = await ctx.db.get("users", userId);
  if (user === null) return;
  const now = Date.now();
  if (user.emailVerificationTime === undefined) {
    await ctx.db.patch("users", userId, { emailVerificationTime: now });
  }
  if (user.welcomeSentAt === undefined && user.role !== "admin" && user.email) {
    await ctx.db.patch("users", userId, { welcomeSentAt: now });
    await ctx.scheduler.runAfter(0, internal.emails.send.sendTemplate, {
      to: user.email,
      userId,
      template: "account.welcome",
      props: { firstName: user.firstName ?? "" },
    });
  }
}
