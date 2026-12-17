"use client";

import { useEffect } from "react";

// Fallback for browsers without CSS scroll timelines: marks .mv-rv/.mv-rvs/.mv-rvl/.mv-drw as seen when 20% in view.
// html.mv-io is only set here, so without JS (or with reduced motion) nothing is ever hidden.
export function RevealObserver() {
  useEffect(() => {
    if (CSS.supports("animation-timeline: view()")) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const root = document.documentElement;
    root.classList.add("mv-io");
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            e.target.classList.add("mv-seen");
            io.unobserve(e.target);
          }
        }
      },
      { threshold: 0.2 },
    );
    const watch = () => document.querySelectorAll(".mv-rv:not(.mv-seen),.mv-rvs:not(.mv-seen),.mv-rvl:not(.mv-seen),.mv-drw:not(.mv-seen)").forEach((el) => io.observe(el));
    watch();
    const mo = new MutationObserver(watch);
    mo.observe(document.body, { childList: true, subtree: true });
    return () => {
      io.disconnect();
      mo.disconnect();
      root.classList.remove("mv-io");
    };
  }, []);
  return null;
}
