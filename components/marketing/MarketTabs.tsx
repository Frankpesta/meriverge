"use client";

import Link from "next/link";
import { useState } from "react";
import { markets } from "@/content/services";
import { cn } from "@/lib/utils";

// Services.dc.html market tabs + detail panel with an illustrative trend line (clearly labelled).
export function MarketTabs() {
  const [sel, setSel] = useState(0);
  const cur = markets[sel];
  return (
    <>
      <div role="tablist" aria-label="Tradable markets" className="mv-rv flex flex-wrap gap-2.5">
        {markets.map((m, i) => (
          <button
            key={m.name}
            type="button"
            role="tab"
            id={`mt-${i}`}
            aria-selected={i === sel}
            aria-controls="mt-panel"
            onClick={() => setSel(i)}
            className={cn("rounded-full border px-[22px] py-3.5 text-[15px] font-semibold transition-colors", i === sel ? "border-mv-crimson bg-mv-crimson text-white" : "border-white/14 text-mv-text-2 hover:text-white")}
          >
            {m.name}
          </button>
        ))}
      </div>
      <div id="mt-panel" role="tabpanel" aria-labelledby={`mt-${sel}`} className="mv-rvs mt-7 flex min-h-[420px] flex-wrap items-center gap-12 rounded-[32px] border border-white/8 bg-[linear-gradient(150deg,var(--mv-surface-2),var(--mv-ink-3))] p-7 sm:p-14">
        <div key={cur.name} className="mv-hero-in flex-[1_1_400px]">
          <p className="font-mono text-[13px] text-mv-rose">{cur.tag}</p>
          <h2 className="mt-3.5 font-display text-[clamp(40px,5vw,68px)] font-bold leading-none tracking-[-0.04em]">{cur.name}</h2>
          <p className="mt-5 max-w-[520px] text-[17px] leading-[1.7] text-mv-text-3">{cur.desc}</p>
          <ul className="mt-7 flex flex-wrap gap-2">
            {cur.chips.map((c) => (
              <li key={c} className="rounded-[10px] border border-white/8 bg-white/5 px-3.5 py-2 font-mono text-[13px] text-mv-text-2">
                {c}
              </li>
            ))}
          </ul>
          <Link href="/sign-up" className="mv-btn mt-9 inline-block rounded-[14px] bg-mv-crimson px-[26px] py-4 font-semibold text-white">
            Start investing in {cur.name}
          </Link>
        </div>
        <div className="relative h-[260px] flex-[1_1_320px] sm:h-[320px]">
          <svg viewBox="0 0 400 320" className="size-full" aria-hidden="true">
            <g stroke="rgba(255,255,255,.06)">
              <path d="M0 80H400M0 160H400M0 240H400" />
            </g>
            <path d={`${cur.line} L400 320 L0 320 Z`} fill="rgba(215,38,61,.14)" />
            <path key={cur.name} className="mv-drt" pathLength={1} d={cur.line} fill="none" stroke="#FF4D5E" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <span className="absolute right-2 top-2 text-[11px] text-mv-dim">Illustrative trend</span>
        </div>
      </div>
    </>
  );
}
