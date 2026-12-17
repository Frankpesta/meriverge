"use client";

import { Marquee } from "@/components/motion/Marquee";
import { useMarket } from "@/hooks/useMarket";
import { cn } from "@/lib/utils";

// Main.dc.html ticker marquee, fed by /api/market (CoinGecko, 60 s cache). Without data it shows symbols only
// (docs/07 §2) — never stale or invented prices.
const SYMBOLS = ["BTC", "ETH", "SOL", "XRP", "BNB", "LTC", "TRX", "USDT"] as const;
const fmt = (n: number) => n.toLocaleString("en-US", { minimumFractionDigits: n < 10 ? 4 : 2, maximumFractionDigits: n < 10 ? 4 : 2 });

export function LiveTicker() {
  const market = useMarket();
  return (
    <div className="relative border-y border-white/7 bg-mv-ink-3">
      <span className="absolute left-0 top-0 z-10 hidden h-full items-center gap-2 bg-mv-ink-3 pl-5 pr-4 text-[11px] font-semibold uppercase tracking-[0.18em] text-mv-signal sm:flex">
        <span className="size-1.5 rounded-full bg-mv-signal mv-blink" aria-hidden="true" />
        {market ? "Live" : "Markets"}
      </span>
      <Marquee label="Live crypto prices">
        {SYMBOLS.map((s) => {
          const p = market?.prices[s];
          const ch = p?.change24h ?? null;
          return (
            <div key={s} className="flex items-center gap-3.5 whitespace-nowrap border-r border-white/6 px-[34px] py-[22px] font-mono text-sm">
              <span className="font-medium text-mv-text">{s}/USD</span>
              {p ? <span className="text-mv-text-2">{fmt(p.usd)}</span> : null}
              {ch !== null ? <span className={cn(ch >= 0 ? "text-mv-signal" : "text-mv-danger")}>{`${ch >= 0 ? "+" : "−"}${Math.abs(ch).toFixed(2)}%`}</span> : null}
            </div>
          );
        })}
      </Marquee>
    </div>
  );
}

export function BtcCardPrice() {
  const market = useMarket();
  const p = market?.prices.BTC;
  if (!p) return <span className="font-mono text-[13px] text-mv-text-4">Live price feed</span>;
  return (
    <span className="font-mono text-[13px] text-mv-text-2">
      ${fmt(p.usd)}
      {p.change24h !== null ? <span className={cn("ml-2", p.change24h >= 0 ? "text-mv-signal" : "text-mv-danger")}>{`${p.change24h >= 0 ? "+" : "−"}${Math.abs(p.change24h).toFixed(2)}%`}</span> : null}
    </span>
  );
}
