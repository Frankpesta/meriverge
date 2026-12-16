import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { api, internal } from "./_generated/api";
import { createMeriUser } from "./auth";
import { requireAdmin, requireApprovedUser, requireUser } from "./lib/auth";
import { parseSignUpProfile } from "./lib/users";
import { signedInUser } from "./test.helpers";
import { makeTest } from "./test.setup";

const profile = {
  email: "new@example.com",
  firstName: "Chidi",
  lastName: "Eze",
  country: "NG",
  phone: "+2348012345678",
};

describe("sign-up profile", () => {
  test("validates and normalises", () => {
    const p = parseSignUpProfile({ ...profile, email: "  New@Example.COM ", acceptTerms: "true", referralCode: "abc1234" });
    expect(p).toMatchObject({ email: "new@example.com", country: "NG", referralCode: "ABC1234" });
  });
  test("requires terms, a country and a phone", () => {
    expect(() => parseSignUpProfile({ ...profile })).toThrow(/accept the terms/);
    expect(() => parseSignUpProfile({ ...profile, acceptTerms: "true", country: "Nigeria" })).toThrow(/country/);
    expect(() => parseSignUpProfile({ ...profile, acceptTerms: "true", phone: "abc" })).toThrow(/phone/);
  });
});

describe("createMeriUser", () => {
  beforeEach(() => vi.stubEnv("ADMIN_EMAILS", "boss@merivergesolutions.com, ops@merivergesolutions.com"));
  afterEach(() => vi.unstubAllEnvs());

  test("creates a user with defaults, a balance row and an audit entry", async () => {
    const t = makeTest();
    const userId = await t.run((ctx) => createMeriUser(ctx, profile));
    const { user, balance, audits } = await t.run(async (ctx) => ({
      user: await ctx.db.get("users", userId),
      balance: await ctx.db.query("balances").withIndex("by_user", (q) => q.eq("userId", userId)).unique(),
      audits: await ctx.db.query("auditLogs").collect(),
    }));
    expect(user).toMatchObject({
      role: "user",
      status: "active",
      kycStatus: "not_submitted",
      publicRef: "MV-100001",
      emailPrefs: { earnings: true, announcements: true },
      searchText: "chidi eze new@example.com mv-100001",
    });
    expect(user?.referralCode).toMatch(/^[A-Z2-9]{7}$/);
    expect(user?.emailVerificationTime).toBeUndefined();
    expect(balance?.availableCents).toBe(0);
    expect(audits.map((a) => a.action)).toEqual(["user.signup"]);
  });

  test("resolves a valid referral code and ignores invalid or suspended referrers", async () => {
    const t = makeTest();
    const referrer = await t.run((ctx) => createMeriUser(ctx, { ...profile, email: "ref@example.com" }));
    const code = (await t.run((ctx) => ctx.db.get("users", referrer)))!.referralCode!;
    const referred = await t.run((ctx) => createMeriUser(ctx, { ...profile, email: "a@example.com", referralCode: code.toLowerCase() }));
    const bogus = await t.run((ctx) => createMeriUser(ctx, { ...profile, email: "b@example.com", referralCode: "NOPE123" }));
    await t.run((ctx) => ctx.db.patch("users", referrer, { status: "suspended" }));
    const late = await t.run((ctx) => createMeriUser(ctx, { ...profile, email: "c@example.com", referralCode: code }));
    const get = (id: typeof referrer) => t.run((ctx) => ctx.db.get("users", id));
    expect((await get(referred))?.referredBy).toBe(referrer);
    expect((await get(bogus))?.referredBy).toBeUndefined();
    expect((await get(late))?.referredBy).toBeUndefined();
  });

  test("seeds admins from ADMIN_EMAILS (no balance row) and audits the promotion", async () => {
    const t = makeTest();
    const id = await t.run((ctx) => createMeriUser(ctx, { ...profile, email: "ops@merivergesolutions.com" }));
    const { user, balance, actions } = await t.run(async (ctx) => ({
      user: await ctx.db.get("users", id),
      balance: await ctx.db.query("balances").withIndex("by_user", (q) => q.eq("userId", id)).unique(),
      actions: (await ctx.db.query("auditLogs").collect()).map((a) => a.action),
    }));
    expect(user?.role).toBe("admin");
    expect(balance).toBeNull();
    expect(actions).toEqual(["user.signup", "user.promote_admin"]);
  });
});

describe("guards and viewer", () => {
  test("me is null when signed out and safe when signed in", async () => {
    const t = makeTest();
    expect(await t.query(api.users.me, {})).toBeNull();
    const { as } = await signedInUser(t, { twoFactorEnabled: true });
    const me = await as.query(api.users.me, {});
    expect(me).toMatchObject({ email: "ada@example.com", emailVerified: true, twoFactorEnabled: true, twoFactorSatisfied: false });
    expect(Object.keys(me!)).not.toContain("twoFactorSecretEnc");
  });

  test("guard matrix", async () => {
    const t = makeTest();
    const unapproved = await signedInUser(t, { email: "u1@example.com" });
    await expect(unapproved.as.run((ctx) => requireApprovedUser(ctx))).rejects.toThrow(/identity verification/);
    await expect(unapproved.as.run((ctx) => requireAdmin(ctx))).rejects.toThrow(/access/);

    const twoFaPending = await signedInUser(t, { email: "u2@example.com", kycStatus: "approved", twoFactorEnabled: true });
    await expect(twoFaPending.as.run((ctx) => requireUser(ctx))).rejects.toThrow(/two-factor/);
    await expect(twoFaPending.as.run((ctx) => requireUser(ctx, { allowPendingTwoFactor: true }))).resolves.toBeTruthy();

    const suspended = await signedInUser(t, { email: "u3@example.com", status: "suspended" });
    await expect(suspended.as.run((ctx) => requireUser(ctx))).rejects.toThrow(/suspended/);
    await expect(suspended.as.run((ctx) => requireUser(ctx, { allowSuspended: true }))).resolves.toBeTruthy();

    const adminNo2fa = await signedInUser(t, { email: "a1@example.com", role: "admin" });
    await expect(adminNo2fa.as.run((ctx) => requireAdmin(ctx))).rejects.toThrow(/two-factor/);
    await expect(adminNo2fa.as.run((ctx) => requireAdmin(ctx, { allowTwoFactorSetup: true }))).resolves.toBeTruthy();
    await expect(adminNo2fa.as.run((ctx) => requireApprovedUser(ctx))).rejects.toThrow(/Admin accounts/);
  });
});

describe("sessions", () => {
  test("without 'keep me signed in' the session is cut to 24 h and deleted on time", async () => {
    vi.useFakeTimers();
    try {
      const t = makeTest();
      const { as, sessionId } = await signedInUser(t);
      await as.mutation(api.sessions.start, { keepSignedIn: false });
      const session = await t.run((ctx) => ctx.db.get("authSessions", sessionId));
      expect(session!.expirationTime - Date.now()).toBeLessThanOrEqual(86_400_000);

      vi.advanceTimersByTime(86_400_000 + 1_000);
      await t.finishInProgressScheduledFunctions();
      expect(await t.run((ctx) => ctx.db.get("authSessions", sessionId))).toBeNull();
      expect(await as.query(api.users.me, {})).toBeNull();
      await expect(as.run((ctx) => requireUser(ctx))).rejects.toThrow(/session has ended/);
    } finally {
      vi.useRealTimers();
    }
  });

  test("'keep me signed in' keeps the 30-day session", async () => {
    const t = makeTest();
    const { as, sessionId } = await signedInUser(t);
    const before = (await t.run((ctx) => ctx.db.get("authSessions", sessionId)))!.expirationTime;
    await as.mutation(api.sessions.start, { keepSignedIn: true });
    expect((await t.run((ctx) => ctx.db.get("authSessions", sessionId)))!.expirationTime).toBe(before);
  });
});

describe("2FA challenge", () => {
  test("completing the challenge satisfies 2FA for this session only; recovery codes are single-use", async () => {
    const t = makeTest();
    const { as, userId } = await signedInUser(t, { twoFactorEnabled: true });
    await t.run((ctx) => ctx.db.patch("users", userId, { twoFactorRecoveryHashes: ["h1", "h2"] }));

    const res = await as.mutation(internal.twoFactor.completeChallenge, { usedRecoveryHash: "h1" });
    expect(res.recoveryCodesRemaining).toBe(1);
    expect((await as.query(api.users.me, {}))?.twoFactorSatisfied).toBe(true);
    await expect(as.mutation(internal.twoFactor.completeChallenge, { usedRecoveryHash: "h1" })).rejects.toThrow(/already been used/);

    // A second session for the same user still needs the challenge.
    const other = await t.run((ctx) => ctx.db.insert("authSessions", { userId, expirationTime: Date.now() + 1e9 }));
    const as2 = t.withIdentity({ subject: `${userId}|${other}`, issuer: "test" });
    expect((await as2.query(api.users.me, {}))?.twoFactorSatisfied).toBe(false);
  });

  test("admins cannot turn 2FA off", async () => {
    const t = makeTest();
    const { as } = await signedInUser(t, { role: "admin", twoFactorEnabled: true });
    await t.run(async (ctx) => {
      const flags = await ctx.db.query("authSessions").first();
      await ctx.db.insert("sessionFlags", { sessionId: flags!._id, userId: flags!.userId, keepSignedIn: true, twoFactorVerifiedAt: 1, createdAt: 1 });
    });
    await expect(as.mutation(internal.twoFactor.disable, {})).rejects.toThrow(/Admins must keep/);
  });
});
