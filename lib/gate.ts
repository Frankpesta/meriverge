import type { FunctionReturnType } from "convex/server";
import type { api } from "@/convex/_generated/api";

// Route gating — docs/02-architecture.md §3, docs/01 §3. Pure, shared by proxy.ts (server) and the
// client gates (reactive). The server functions enforce the same rules independently.

export type Me = FunctionReturnType<typeof api.users.me>;

/** Dashboard routes allowed before KYC approval (docs/01 §3). */
const KYC_ALLOW = [/^\/dashboard\/verification$/, /^\/dashboard\/settings(\/.*)?$/, /^\/dashboard\/notifications$/, /^\/dashboard\/support(\/.*)?$/];

const SUPPORT = /^\/dashboard\/support(\/.*)?$/;

export type GateResult = { kind: "ok" } | { kind: "redirect"; to: string } | { kind: "notFound" } | { kind: "signOut"; to: string };

function withNext(path: string, next: string): string {
  return `${path}?next=${encodeURIComponent(next)}`;
}

/** Callers only evaluate gates for requests that carry auth cookies, so `me === null` means the session ended. */
function sessionGate(me: Me, pathname: string): GateResult | null {
  if (me === null) return { kind: "signOut", to: withNext("/sign-in", pathname) };
  if (!me.emailVerified) return { kind: "redirect", to: `/verify-email?email=${encodeURIComponent(me.email)}` };
  if (!me.twoFactorSatisfied) return { kind: "redirect", to: withNext("/two-factor", pathname) };
  return null;
}

export function dashboardGate(me: Me, pathname: string): GateResult {
  const s = sessionGate(me, pathname);
  if (s !== null || me === null) return s ?? { kind: "redirect", to: "/sign-in" };
  if (me.role === "admin") return { kind: "redirect", to: "/admin" };
  if (me.status === "suspended") {
    // Suspended users keep support (docs/04 §12: support functions allow suspended users).
    return pathname === "/dashboard/suspended" || SUPPORT.test(pathname) ? { kind: "ok" } : { kind: "redirect", to: "/dashboard/suspended" };
  }
  if (pathname === "/dashboard/suspended") return { kind: "redirect", to: "/dashboard" };
  if (me.kycStatus !== "approved") {
    return KYC_ALLOW.some((re) => re.test(pathname)) ? { kind: "ok" } : { kind: "redirect", to: "/dashboard/verification" };
  }
  if (pathname === "/dashboard/verification") return { kind: "redirect", to: "/dashboard?verified=1" };
  return { kind: "ok" };
}

export function adminGate(me: Me, pathname: string): GateResult {
  const s = sessionGate(me, pathname);
  if (s !== null || me === null) return s ?? { kind: "redirect", to: "/sign-in" };
  // Don't reveal that the admin area exists (docs/02 §3).
  if (me.role !== "admin") return { kind: "notFound" };
  if (!me.twoFactorEnabled && pathname !== "/admin/account") return { kind: "redirect", to: "/admin/account?setup2fa=1" };
  return { kind: "ok" };
}

/** Where to send a user right after signing in. Only same-origin relative paths are honoured. */
export function postSignInPath(me: NonNullable<Me>, next: string | null): string {
  const safeNext = next && next.startsWith("/") && !next.startsWith("//") ? next : null;
  if (me.role === "admin") return safeNext?.startsWith("/admin") ? safeNext : "/admin";
  if (me.kycStatus !== "approved") return "/dashboard/verification";
  return safeNext?.startsWith("/dashboard") ? safeNext : "/dashboard";
}
