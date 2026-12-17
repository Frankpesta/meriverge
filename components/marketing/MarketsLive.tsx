"use client";

import { useState } from "react";
import { useMarket } from "@/hooks/useMarket";
import { cn } from "@/lib/utils";
import { TradingViewWidget } from "./TradingViewWidget";

// Markets.dc.html: featured chart (TradingView advanced chart, symbol switch), heat tiles from /api/market,
// and market overview tabs (TradingView market quotes per category). No sample numbers anywhere.
const FEATURED = [
  { label: "Bitcoin", symbol: "BITSTAMP:BTCUSD" },
  { label: "Ethereum", symbol: "BITSTAMP:ETHUSD" },
  { label: "Gold", symbol: "OANDA:XAUUSD" },
  { label: "EUR/USD", symbol: "FX:EURUSD" },
  { label: "Crude oil", symbol: "TVC:USOIL" },
];

export function FeaturedChart() {
  const [sel, setSel] = useState(0);
  return (
    <div className="mv-rvs mx-auto max-w-[1240px] rounded-[28px] border border-white/8 bg-mv-surface-0 p-4 sm:p-7">
      <div role="tablist" aria-label="Chart symbol" className="flex flex-wrap gap-1.5 rounded-xl bg-white/4 p-[5px] sm:w-fit">
        {FEATURED.map((f, i) => (
          <button key={f.symbol} type="button" role="tab" aria-selected={i === sel} onClick={() => setSel(i)} className={cn("rounded-[9px] px-3.5 py-2 text-[13px] font-semibold", i === sel ? "bg-mv-crimson text-white" : "text-mv-muted hover:text-mv-text")}>
            {f.label}
          </button>
        ))}
      </div>
      <div className="mt-5">
        <TradingViewWidget
          script="embed-widget-advanced-chart.js"
          title={`${FEATURED[sel].label} price chart`}
          height={460}
          config={{ symbol: FEATURED[sel].symbol, interval: "D", timezone: "Etc/UTC", style: "3", backgroundColor: "rgba(13, 16, 23, 1)", gridColor: "rgba(255, 255, 255, 0.06)", allow_symbol_change: false, hide_side_toolbar: true, hide_volume: true, save_image: false, calendar: false, support_host: "https://www.tradingview.com" }}
        />
      </div>
      <p className="mt-3 text-xs text-mv-dim">Charts by TradingView. Prices are indicative and not an offer to trade.</p>
    </div>
  );
}

const HEAT = ["BTC", "ETH", "SOL", "XRP", "BNB", "LTC", "TRX", "USDT"] as const;

export function HeatTiles() {
  const market = useMarket();
  return (
    <div className="mx-auto grid max-w-[1240px] grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-8">
      {HEAT.map((s) => {
        const ch = market?.prices[s]?.change24h ?? null;
        const v = ch === null ? 0 : Math.max(-1, Math.min(1, ch / 4));
        const bg = ch === null ? "rgba(255,255,255,.04)" : v >= 0 ? `rgba(61,220,151,${(0.1 + v * 0.35).toFixed(2)})` : `rgba(255,77,94,${(0.1 - v * 0.45).toFixed(2)})`;
        return (
          <div key={s} className="mv-rv flex min-h-[110px] flex-col justify-between rounded-[18px] p-5" style={{ background: bg }}>
            <span className="font-display font-semibold">{s}</span>
            <span className="font-mono text-lg">{ch === null ? "—" : `${ch >= 0 ? "+" : "−"}${Math.abs(ch).toFixed(2)}%`}</span>
          </div>
        );
      })}
    </div>
  );
}

const CATS = {
  Crypto: [["BITSTAMP:BTCUSD", "Bitcoin"], ["BITSTAMP:ETHUSD", "Ethereum"], ["COINBASE:SOLUSD", "Solana"], ["BITSTAMP:XRPUSD", "XRP"], ["BINANCE:BNBUSDT", "BNB"], ["BITSTAMP:LTCUSD", "Litecoin"]],
  Forex: [["FX:EURUSD", "EUR/USD"], ["FX:GBPUSD", "GBP/USD"], ["FX:USDJPY", "USD/JPY"], ["FX:AUDUSD", "AUD/USD"], ["FX:USDCHF", "USD/CHF"], ["FX:USDCAD", "USD/CAD"]],
  Metals: [["OANDA:XAUUSD", "Gold"], ["OANDA:XAGUSD", "Silver"], ["OANDA:XPTUSD", "Platinum"], ["OANDA:XPDUSD", "Palladium"]],
  Energy: [["TVC:USOIL", "WTI crude"], ["TVC:UKOIL", "Brent crude"], ["NYMEX:NG1!", "Natural gas"]],
} as const;
type Cat = keyof typeof CATS;

export function MarketOverview() {
  const [cat, setCat] = useState<Cat>("Crypto");
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-5">
        <h2 className="font-display text-[clamp(32px,3.6vw,48px)] font-bold tracking-[-0.03em]">Market overview</h2>
        <div role="tablist" aria-label="Market category" className="flex flex-wrap gap-2">
          {(Object.keys(CATS) as Cat[]).map((k) => (
            <button key={k} type="button" role="tab" aria-selected={k === cat} onClick={() => setCat(k)} className={cn("rounded-full border px-[18px] py-[11px] text-sm font-semibold", k === cat ? "border-mv-text bg-mv-text text-mv-ink" : "border-white/14 text-mv-text-2 hover:text-white")}>
              {k}
            </button>
          ))}
        </div>
      </div>
      <div className="mt-7 rounded-3xl border border-white/8 bg-mv-surface-0 p-3 sm:p-5">
        <TradingViewWidget
          script="embed-widget-market-quotes.js"
          title={`${cat} quotes`}
          height={CATS[cat].length * 36 + 72}
          config={{ isTransparent: false, backgroundColor: "#0d1017", showSymbolLogo: true, symbolsGroups: [{ name: cat, symbols: CATS[cat].map(([name, displayName]) => ({ name, displayName })) }] }}
        />
      </div>
      <p className="mt-3 text-xs text-mv-dim">Quotes by TradingView. Informational only — not investment advice.</p>
    </>
  );
}
