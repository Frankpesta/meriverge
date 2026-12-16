"use client";

import { useMutation, useQuery } from "convex/react";
import { formatDistanceToNowStrict } from "date-fns";
import { Monitor, Smartphone } from "lucide-react";
import { toast } from "sonner";
import { Card, CardTitle, SkeletonBlock } from "@/components/dashboard/primitives";
import { Button } from "@/components/ui/button";
import { api } from "@/convex/_generated/api";
import { toastError } from "@/lib/errors";

function describe(ua?: string): { label: string; mobile: boolean } {
  if (!ua) return { label: "Unknown device", mobile: false };
  const browser = /Edg\//.test(ua) ? "Edge" : /Firefox\//.test(ua) ? "Firefox" : /Chrome\//.test(ua) ? "Chrome" : /Safari\//.test(ua) ? "Safari" : "Browser";
  const os = /iPhone|iPad/.test(ua) ? "iPhone" : /Android/.test(ua) ? "Android" : /Mac OS X/.test(ua) ? "macOS" : /Windows/.test(ua) ? "Windows" : /Linux/.test(ua) ? "Linux" : "device";
  return { label: `${browser} on ${os}`, mobile: /iPhone|iPad|Android/.test(ua) };
}

export function SessionsCard() {
  const sessions = useQuery(api.sessions.list);
  const revoke = useMutation(api.sessions.revoke);
  const revokeOthers = useMutation(api.sessions.revokeOthers);
  const others = sessions?.filter((s) => !s.current).length ?? 0;

  return (
    <Card className="pb-1.5 pt-5">
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 sm:px-7">
        <CardTitle>Active sessions</CardTitle>
        {others > 0 ? (
          <Button variant="ghost" size="sm" onClick={() => void revokeOthers({}).then((r) => toast.success(`Signed out ${r.revoked} other session${r.revoked === 1 ? "" : "s"}`), toastError)}>
            Sign out other sessions
          </Button>
        ) : null}
      </div>
      {sessions === undefined ? (
        <div className="px-5 py-4 sm:px-7">
          <SkeletonBlock className="h-12" />
        </div>
      ) : (
        <ul className="mt-2">
          {sessions.map((s) => {
            const d = describe(s.userAgent);
            const Icon = d.mobile ? Smartphone : Monitor;
            return (
              <li key={s.id} className="flex items-center justify-between gap-3.5 border-t border-white/5 px-5 py-3.5 sm:px-7">
                <span className="flex min-w-0 items-center gap-3">
                  <Icon className="size-5 shrink-0 text-mv-muted" strokeWidth={1.8} aria-hidden="true" />
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold">{d.label}</span>
                    <span className="mt-0.5 block text-xs text-mv-dim">
                      Signed in {formatDistanceToNowStrict(s.startedAt, { addSuffix: true })}
                      {s.current ? " · this device" : ""}
                      {s.keepSignedIn ? "" : " · 24 h session"}
                    </span>
                  </span>
                </span>
                {s.current ? (
                  <span className="text-[13px] font-semibold text-mv-signal">Current</span>
                ) : (
                  <button type="button" className="min-h-9 rounded-lg px-2 text-[13px] font-semibold text-mv-rose hover:bg-white/4" onClick={() => void revoke({ sessionId: s.id }).then(() => toast.success("Session signed out"), toastError)}>
                    Sign out
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}
