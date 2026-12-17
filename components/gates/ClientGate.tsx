"use client";

import { useQuery } from "convex/react";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { api } from "@/convex/_generated/api";
import { useSignOut } from "@/hooks/useSession";
import { adminGate, dashboardGate } from "@/lib/gate";

/**
 * Reactive twin of the proxy.ts gate: when `users.me` changes (KYC approved, suspended, 2FA reset…)
 * the user is moved immediately without a reload. The server still enforces everything independently.
 */
export function ClientGate({ area, children }: { area: "dashboard" | "admin"; children: ReactNode }) {
  const me = useQuery(api.users.me);
  const pathname = usePathname();
  const router = useRouter();
  const signOutAndLeave = useSignOut();

  const result = me === undefined ? null : area === "admin" ? adminGate(me, pathname) : dashboardGate(me, pathname);

  useEffect(() => {
    if (result === null || result.kind === "ok") return;
    if (result.kind === "signOut") {
      // Shared with the sign-out buttons: one sign-out at a time, then a full page load (D63).
      void signOutAndLeave(`${result.to}&expired=1`);
    } else if (result.kind === "notFound") {
      router.replace("/");
    } else {
      router.replace(result.to);
    }
  }, [result, router, signOutAndLeave]);

  // While `me` loads, render the page: proxy.ts already gated this request server-side and every query is
  // guarded, so there's nothing to hide. Only blank the page while a redirect is in flight.
  if (result !== null && result.kind !== "ok") return null;
  return <>{children}</>;
}
