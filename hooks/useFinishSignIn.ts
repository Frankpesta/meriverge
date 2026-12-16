"use client";

import { useMutation } from "convex/react";
import { useCallback } from "react";
import { api } from "@/convex/_generated/api";

/** Only same-origin relative paths into the app are honoured as `next`. */
export function safeNext(next: string | null): string | null {
  if (!next || !next.startsWith("/") || next.startsWith("//")) return null;
  return next.startsWith("/dashboard") || next.startsWith("/admin") ? next : null;
}

/**
 * After Convex Auth returns a session: record session flags, then do a full navigation so the auth cookies
 * are sent and proxy.ts (the authoritative server gate, lib/gate.ts) routes to 2FA / admin / KYC / home.
 */
export function useFinishSignIn() {
  const startSession = useMutation(api.sessions.start);
  return useCallback(
    async (opts: { keepSignedIn: boolean; next: string | null }) => {
      await startSession({ keepSignedIn: opts.keepSignedIn, userAgent: navigator.userAgent });
      window.location.assign(safeNext(opts.next) ?? "/dashboard");
    },
    [startSession],
  );
}
