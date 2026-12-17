"use client";

import { useMutation } from "convex/react";
import { useCallback } from "react";
import { api } from "@/convex/_generated/api";
import { errorInfo } from "@/lib/errors";
import { useWaitForAuth } from "./useSession";

/** Only same-origin relative paths into the app are honoured as `next`. */
export function safeNext(next: string | null): string | null {
  if (!next || !next.startsWith("/") || next.startsWith("//")) return null;
  return next.startsWith("/dashboard") || next.startsWith("/admin") ? next : null;
}

/**
 * After Convex Auth returns a session: wait until the client is really authenticated with it, record session
 * flags (keep-me-signed-in, device), then do a full navigation so the auth cookies are sent and proxy.ts (the
 * authoritative server gate, lib/gate.ts) routes to 2FA / admin / KYC / home (D63).
 */
export function useFinishSignIn() {
  const startSession = useMutation(api.sessions.start);
  const waitForAuth = useWaitForAuth();
  return useCallback(
    async (opts: { keepSignedIn: boolean; next: string | null }) => {
      await waitForAuth();
      for (let attempt = 0; ; attempt++) {
        try {
          await startSession({ keepSignedIn: opts.keepSignedIn, userAgent: navigator.userAgent });
          break;
        } catch (err) {
          // The socket may still be re-authenticating with the new token: retry briefly before giving up.
          if (errorInfo(err).code !== "UNAUTHENTICATED" || attempt >= 4) throw err;
          await new Promise((r) => setTimeout(r, 400 * (attempt + 1)));
        }
      }
      window.location.assign(safeNext(opts.next) ?? "/dashboard");
    },
    [startSession, waitForAuth],
  );
}
