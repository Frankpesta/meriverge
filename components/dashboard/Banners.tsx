"use client";

import { useQuery } from "convex/react";
import { ShieldAlert, TriangleAlert, X } from "lucide-react";
import Link from "next/link";
import { useSyncExternalStore } from "react";
import { api } from "@/convex/_generated/api";

// Global banners (docs/05 §0): maintenance message; "Turn on 2FA" nudge dismissible for 7 days.
const NUDGE_KEY = "mv:2fa-nudge-dismissed-until";

const listeners = new Set<() => void>();
const subscribe = (fn: () => void) => {
  listeners.add(fn);
  window.addEventListener("storage", fn);
  return () => {
    listeners.delete(fn);
    window.removeEventListener("storage", fn);
  };
};
const readHidden = () => Number(window.localStorage.getItem(NUDGE_KEY) ?? 0) > Date.now();

export function Banners() {
  const me = useQuery(api.users.me);
  const chrome = useQuery(api.shell.userChrome);
  // Server snapshot = hidden, so the nudge never flashes during hydration.
  const nudgeHidden = useSyncExternalStore(subscribe, readHidden, () => true);
  const setNudgeHidden = () => listeners.forEach((fn) => fn());

  const showNudge = me && !me.twoFactorEnabled && !nudgeHidden;
  if (!chrome?.maintenanceMessage && !showNudge) return null;

  return (
    <div className="flex flex-col gap-3 px-4 pt-4 sm:px-6 lg:px-8">
      {chrome?.maintenanceMessage ? (
        <div role="status" className="flex items-start gap-3 rounded-2xl border border-mv-gold/35 bg-mv-gold/8 px-4 py-3 text-sm text-mv-pill-pending">
          <TriangleAlert className="mt-0.5 size-[18px] shrink-0" aria-hidden="true" />
          <p>{chrome.maintenanceMessage}</p>
        </div>
      ) : null}
      {showNudge ? (
        <div className="flex items-start gap-3 rounded-2xl border border-mv-blue/30 bg-mv-blue/8 px-4 py-3 text-sm text-mv-pill-info">
          <ShieldAlert className="mt-0.5 size-[18px] shrink-0" aria-hidden="true" />
          <p className="flex-1">
            Protect your account with two-factor authentication.{" "}
            <Link href="/dashboard/settings/security" className="font-semibold text-white underline-offset-2 hover:underline">
              Turn on 2FA
            </Link>
          </p>
          <button
            type="button"
            aria-label="Dismiss for 7 days"
            className="-m-1 grid size-8 place-items-center rounded-lg hover:bg-white/5"
            onClick={() => {
              window.localStorage.setItem(NUDGE_KEY, String(Date.now() + 7 * 24 * 60 * 60 * 1000));
              setNudgeHidden();
            }}
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>
      ) : null}
    </div>
  );
}
