"use client";

import { useEffect } from "react";

// Smartsupp live chat (D64). Shown on marketing pages and the user dashboard only. The script loads once per page load;
// leaving a layout that renders this hides the widget (so it doesn't follow a client-side navigation into /admin or /auth)
// and coming back shows it again.
const KEY = "46ffbfccf22cbf5411772fc3ea3a49c07d7cf5dd";

type SmartsuppFn = ((...args: unknown[]) => void) & { _?: unknown[][] };
declare global {
  interface Window {
    smartsupp?: SmartsuppFn;
    _smartsupp?: Record<string, unknown>;
  }
}

/** `raiseOnMobile`: lift the chat button above the dashboard's bottom tab bar (< 1024px). Applies when this layout loads the script. */
export function SmartsuppChat({ raiseOnMobile = false }: { raiseOnMobile?: boolean }) {
  useEffect(() => {
    if (window.smartsupp) {
      window.smartsupp("chat:show");
    } else {
      const config = (window._smartsupp = window._smartsupp ?? {});
      config.key = KEY;
      if (raiseOnMobile && window.innerWidth < 1024) config.offsetY = 100;
      // Same queueing stub as Smartsupp's snippet: calls made before the loader arrives are kept in `smartsupp._`.
      const fn: SmartsuppFn = (...args: unknown[]) => {
        fn._?.push(args);
      };
      fn._ = [];
      window.smartsupp = fn;
      const s = document.createElement("script");
      s.async = true;
      s.charset = "utf-8";
      s.src = "https://www.smartsuppchat.com/loader.js?";
      document.body.appendChild(s);
    }
    return () => {
      window.smartsupp?.("chat:hide");
    };
  }, [raiseOnMobile]);
  return null;
}
