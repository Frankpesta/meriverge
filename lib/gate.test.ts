import { describe, expect, test } from "vitest";
import { adminGate, dashboardGate, postSignInPath, type Me } from "./gate";

const base: NonNullable<Me> = {
  id: "u1" as never,
  email: "ada@example.com",
  firstName: "Ada",
  lastName: "O",
  role: "user",
  status: "active",
  kycStatus: "approved",
  publicRef: "MV-100001",
  referralCode: "ABCDEFG",
  emailVerified: true,
  twoFactorEnabled: false,
  twoFactorSatisfied: true,
  sessionStarted: true,
  country: "NG",
  phone: undefined,
  sessionExpiresAt: undefined,
  suspendedReason: undefined,
};

describe("dashboardGate", () => {
  test("ended session (me = null) → sign out and back to sign-in with next", () => {
    expect(dashboardGate(null, "/dashboard/plans")).toEqual({ kind: "signOut", to: "/sign-in?next=%2Fdashboard%2Fplans" });
  });
  test("unverified email → verify-email", () => {
    expect(dashboardGate({ ...base, emailVerified: false }, "/dashboard")).toMatchObject({ to: expect.stringMatching(/^\/verify-email/) });
  });
  test("2FA pending → two-factor", () => {
    expect(dashboardGate({ ...base, twoFactorEnabled: true, twoFactorSatisfied: false }, "/dashboard")).toMatchObject({ to: "/two-factor?next=%2Fdashboard" });
  });
  test("KYC not approved: only the allow-list", () => {
    const u = { ...base, kycStatus: "pending" as const };
    for (const ok of ["/dashboard/verification", "/dashboard/settings/security", "/dashboard/notifications", "/dashboard/support/new"]) {
      expect(dashboardGate(u, ok)).toEqual({ kind: "ok" });
    }
    for (const blocked of ["/dashboard", "/dashboard/deposit", "/dashboard/plans/x", "/dashboard/settingsX"]) {
      expect(dashboardGate(u, blocked)).toEqual({ kind: "redirect", to: "/dashboard/verification" });
    }
  });
  test("approved user leaving verification goes home", () => {
    expect(dashboardGate(base, "/dashboard/verification")).toEqual({ kind: "redirect", to: "/dashboard?verified=1" });
    expect(dashboardGate(base, "/dashboard/deposit")).toEqual({ kind: "ok" });
  });
  test("suspended users only see the suspended page", () => {
    const u = { ...base, status: "suspended" as const };
    expect(dashboardGate(u, "/dashboard")).toEqual({ kind: "redirect", to: "/dashboard/suspended" });
    expect(dashboardGate(u, "/dashboard/suspended")).toEqual({ kind: "ok" });
    expect(dashboardGate(u, "/dashboard/support/new")).toEqual({ kind: "ok" });
    expect(dashboardGate(u, "/dashboard/deposit")).toEqual({ kind: "redirect", to: "/dashboard/suspended" });
  });
  test("admins are sent to /admin", () => {
    expect(dashboardGate({ ...base, role: "admin" }, "/dashboard")).toEqual({ kind: "redirect", to: "/admin" });
  });
});

describe("adminGate", () => {
  test("non-admins get notFound", () => expect(adminGate(base, "/admin").kind).toBe("notFound"));
  test("admins without 2FA must set it up first", () => {
    const a = { ...base, role: "admin" as const };
    expect(adminGate(a, "/admin/users")).toEqual({ kind: "redirect", to: "/admin/account?setup2fa=1" });
    expect(adminGate(a, "/admin/account")).toEqual({ kind: "ok" });
    expect(adminGate({ ...a, twoFactorEnabled: true }, "/admin/users")).toEqual({ kind: "ok" });
  });
});

describe("postSignInPath", () => {
  test("ignores off-site next values", () => {
    expect(postSignInPath(base, "//evil.example/x")).toBe("/dashboard");
    expect(postSignInPath(base, "https://evil.example")).toBe("/dashboard");
    expect(postSignInPath(base, "/dashboard/plans")).toBe("/dashboard/plans");
  });
  test("unapproved users go to verification; admins to /admin", () => {
    expect(postSignInPath({ ...base, kycStatus: "not_submitted" }, "/dashboard/plans")).toBe("/dashboard/verification");
    expect(postSignInPath({ ...base, role: "admin" }, "/dashboard")).toBe("/admin");
  });
});
