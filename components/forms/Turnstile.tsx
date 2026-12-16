"use client";

import { forwardRef, type RefObject, useCallback, useEffect, useImperativeHandle, useRef, useState } from "react";

// Cloudflare Turnstile (D17). Explicit rendering so each form gets its own widget, token and action.
// The token is verified server-side in Convex (convex/lib/turnstile.ts); this component only collects it.

type TurnstileApi = {
  render: (el: HTMLElement, opts: Record<string, unknown>) => string;
  reset: (id?: string) => void;
  remove: (id: string) => void;
};
declare global {
  interface Window {
    turnstile?: TurnstileApi;
    __mvTurnstileLoad?: Promise<void>;
  }
}

const SCRIPT_SRC = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
const SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? "";

function loadScript(): Promise<void> {
  if (typeof window === "undefined") return Promise.resolve();
  if (window.turnstile) return Promise.resolve();
  if (window.__mvTurnstileLoad) return window.__mvTurnstileLoad;
  window.__mvTurnstileLoad = new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = SCRIPT_SRC;
    s.async = true;
    s.defer = true;
    s.onload = () => resolve();
    s.onerror = () => {
      window.__mvTurnstileLoad = undefined;
      reject(new Error("Turnstile failed to load"));
    };
    document.head.appendChild(s);
  });
  return window.__mvTurnstileLoad;
}

export type TurnstileHandle = {
  reset: () => void;
  /** Resolves with a fresh token, waiting for the widget if it hasn't finished yet. */
  getToken: (timeoutMs?: number) => Promise<string>;
};

export const Turnstile = forwardRef<
  TurnstileHandle,
  { action: string; onToken?: (token: string | null) => void; className?: string }
>(function Turnstile({ action, onToken, className }, ref) {
  const container = useRef<HTMLDivElement>(null);
  const widgetId = useRef<string | null>(null);
  const token = useRef<string | null>(null);
  const waiters = useRef<Array<(t: string) => void>>([]);
  const onTokenRef = useRef(onToken);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    onTokenRef.current = onToken;
  }, [onToken]);

  const setToken = useCallback((t: string | null) => {
    token.current = t;
    onTokenRef.current?.(t);
    if (t) {
      for (const resolve of waiters.current.splice(0)) resolve(t);
    }
  }, []);

  const reset = useCallback(() => {
    setToken(null);
    if (widgetId.current && window.turnstile) window.turnstile.reset(widgetId.current);
  }, [setToken]);

  const getToken = useCallback((timeoutMs = 15_000) => {
    if (token.current) return Promise.resolve(token.current);
    return new Promise<string>((resolve, reject) => {
      const timer = setTimeout(() => {
        waiters.current = waiters.current.filter((w) => w !== done);
        reject(new Error("Turnstile token timeout"));
      }, timeoutMs);
      const done = (t: string) => {
        clearTimeout(timer);
        resolve(t);
      };
      waiters.current.push(done);
    });
  }, []);

  useImperativeHandle(ref, () => ({ reset, getToken }), [reset, getToken]);

  useEffect(() => {
    let cancelled = false;
    loadScript()
      .then(() => {
        if (cancelled || !container.current || !window.turnstile) return;
        widgetId.current = window.turnstile.render(container.current, {
          sitekey: SITE_KEY,
          action,
          theme: "dark",
          size: "flexible",
          appearance: "interaction-only",
          callback: (t: string) => setToken(t),
          "expired-callback": () => setToken(null),
          "error-callback": () => {
            setToken(null);
            return true; // let Turnstile retry
          },
        });
      })
      .catch(() => setFailed(true));
    return () => {
      cancelled = true;
      if (widgetId.current && window.turnstile) window.turnstile.remove(widgetId.current);
      widgetId.current = null;
    };
  }, [action, setToken]);

  return (
    <div className={className}>
      <div ref={container} />
      {failed ? (
        <p role="alert" className="mt-2 text-sm text-mv-danger">
          The security check couldn&apos;t load. Check your connection or disable content blockers, then refresh.
        </p>
      ) : null}
    </div>
  );
});

/** Waits for the widget's token; null if it never arrives (blocked script, network) so the form can say so. */
export async function captchaToken(ref: RefObject<TurnstileHandle | null>): Promise<string | null> {
  try {
    return (await ref.current?.getToken()) ?? null;
  } catch {
    return null;
  }
}
