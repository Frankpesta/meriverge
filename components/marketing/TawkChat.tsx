"use client";

import { useEffect } from "react";

// docs/07 §1 Tawk.to widget on marketing pages. Loads only when NEXT_PUBLIC_TAWK_PROPERTY_ID (+ widget id) is set.
const PROPERTY = process.env.NEXT_PUBLIC_TAWK_PROPERTY_ID;
const WIDGET = process.env.NEXT_PUBLIC_TAWK_WIDGET_ID ?? "default";

export const tawkEnabled = Boolean(PROPERTY);

export function TawkChat() {
  useEffect(() => {
    if (!PROPERTY || document.getElementById("tawk-script")) return;
    const s = document.createElement("script");
    s.id = "tawk-script";
    s.async = true;
    s.src = `https://embed.tawk.to/${PROPERTY}/${WIDGET}`;
    s.charset = "UTF-8";
    s.setAttribute("crossorigin", "*");
    document.body.appendChild(s);
  }, []);
  return null;
}
