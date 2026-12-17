"use client";

import { useAuthActions } from "@convex-dev/auth/react";
import { useConvexAuth } from "convex/react";
import { useCallback, useEffect, useRef } from "react";

// Browser session handling (D63). One place for every sign-out, and a clean slate before every sign-in:
//
// - Sign-out runs at most once at a time (callers share the in-flight promise) and always ends with a full page
//   load, so no React/Convex client state from the previous account survives and no other component can fire a
//   second, late sign-out that wipes the next account's cookies.
// - Before signing in, any leftover session (cookies from a previous account, an expired 24 h session) is cleared
//   first, waiting for a sign-out that may still be in flight.

let inflight: Promise<void> | null = null;

/** Clears the current Convex Auth session (cookies + client token). Safe to call when signed out. */
function clearOnce(signOut: () => Promise<void>): Promise<void> {
  if (!inflight) {
    inflight = signOut()
      .catch(() => undefined)
      .finally(() => {
        inflight = null;
      });
  }
  return inflight;
}

/** Sign out and land on `to` with a full page load. */
export function useSignOut() {
  const { signOut } = useAuthActions();
  return useCallback(
    async (to = "/sign-in") => {
      await clearOnce(signOut);
      window.location.replace(to);
    },
    [signOut],
  );
}

/** For sign-in forms: wipe any previous session before starting a new one. */
export function useClearSession() {
  const { signOut } = useAuthActions();
  return useCallback(() => clearOnce(signOut), [signOut]);
}

/** Resolves once the Convex client is authenticated with the new session (or after `timeoutMs`). */
export function useWaitForAuth() {
  const { isAuthenticated } = useConvexAuth();
  const ref = useRef(isAuthenticated);
  useEffect(() => {
    ref.current = isAuthenticated;
  }, [isAuthenticated]);
  return useCallback(async (timeoutMs = 15_000) => {
    const start = Date.now();
    while (!ref.current && Date.now() - start < timeoutMs) await new Promise((r) => setTimeout(r, 100));
    return ref.current;
  }, []);
}
