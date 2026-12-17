"use client";

import { useEffect, useRef, useState } from "react";

// TradingView embeds (docs/07 §2), lazy-loaded when scrolled into view (docs/07 §4 performance budget).
export function TradingViewWidget({ script, config, height, title }: { script: string; config: Record<string, unknown>; height: number; title: string }) {
  const host = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  const key = JSON.stringify(config);

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => e.isIntersecting && (setVisible(true), io.disconnect()), { rootMargin: "200px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    const el = host.current;
    if (!visible || !el) return;
    // TradingView's standard markup: an empty placeholder, then the script. The script appends the chart after
    // it, so the placeholder must not take up space (a 100%-tall one pushed the chart out of view).
    el.innerHTML = '<div class="tradingview-widget-container__widget"></div>';
    const s = document.createElement("script");
    s.src = `https://s3.tradingview.com/external-embedding/${script}`;
    s.async = true;
    s.type = "text/javascript";
    // Widgets differ: the advanced chart reads `theme`, the list widgets read `colorTheme`.
    const theme = script.includes("advanced-chart") ? { theme: "dark" } : { colorTheme: "dark" };
    s.innerHTML = JSON.stringify({ ...theme, isTransparent: true, locale: "en", width: "100%", height, ...config });
    el.appendChild(s);
    return () => {
      el.innerHTML = "";
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- re-embed only when the config changes
  }, [visible, key, script, height]);

  return (
    <div className="relative w-full overflow-hidden" style={{ height }} role="region" aria-label={title}>
      {/* The host is only ever written by the embed script (no React children). */}
      <div ref={host} className="tradingview-widget-container size-full" />
      {!visible ? <div className="absolute inset-0 animate-pulse rounded-2xl bg-white/3" aria-hidden="true" /> : null}
    </div>
  );
}
