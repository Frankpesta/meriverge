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
    el.innerHTML = '<div class="tradingview-widget-container__widget" style="height:100%;width:100%"></div>';
    const s = document.createElement("script");
    s.src = `https://s3.tradingview.com/external-embedding/${script}`;
    s.async = true;
    s.type = "text/javascript";
    s.innerHTML = JSON.stringify({ ...config, colorTheme: "dark", isTransparent: true, locale: "en", width: "100%", height });
    el.appendChild(s);
    return () => {
      el.innerHTML = "";
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- re-embed only when the config changes
  }, [visible, key, script, height]);

  return (
    <div className="tradingview-widget-container relative w-full overflow-hidden" style={{ height }} role="region" aria-label={title}>
      {/* The host is only ever written by the embed script (no React children). */}
      <div ref={host} className="size-full" />
      {!visible ? <div className="absolute inset-0 animate-pulse rounded-2xl bg-white/3" aria-hidden="true" /> : null}
    </div>
  );
}
