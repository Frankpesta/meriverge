import { NextResponse } from "next/server";

// docs/07 §2: cached CoinGecko prices (revalidate 60 s). On failure the client hides prices — never stale guesses.
export const revalidate = 60;

const IDS: Record<string, string> = {
  BTC: "bitcoin",
  ETH: "ethereum",
  USDT: "tether",
  USDC: "usd-coin",
  BNB: "binancecoin",
  SOL: "solana",
  XRP: "ripple",
  LTC: "litecoin",
  TRX: "tron",
};

export type MarketResponse = {
  ok: boolean;
  updatedAt: number;
  prices: Record<string, { usd: number; change24h: number | null }>;
};

export async function GET() {
  const url = new URL("https://api.coingecko.com/api/v3/simple/price");
  url.searchParams.set("ids", Object.values(IDS).join(","));
  url.searchParams.set("vs_currencies", "usd");
  url.searchParams.set("include_24hr_change", "true");
  const headers: Record<string, string> = { accept: "application/json" };
  if (process.env.COINGECKO_API_KEY) headers["x-cg-demo-api-key"] = process.env.COINGECKO_API_KEY;
  try {
    const res = await fetch(url, { headers, next: { revalidate: 60 } });
    if (!res.ok) throw new Error(`CoinGecko ${res.status}`);
    const data = (await res.json()) as Record<string, { usd?: number; usd_24h_change?: number }>;
    const prices: MarketResponse["prices"] = {};
    for (const [symbol, id] of Object.entries(IDS)) {
      const row = data[id];
      if (row && typeof row.usd === "number" && row.usd > 0) {
        prices[symbol] = { usd: row.usd, change24h: typeof row.usd_24h_change === "number" ? row.usd_24h_change : null };
      }
    }
    return NextResponse.json<MarketResponse>({ ok: true, updatedAt: Date.now(), prices });
  } catch {
    return NextResponse.json<MarketResponse>({ ok: false, updatedAt: Date.now(), prices: {} }, { headers: { "Cache-Control": "no-store" } });
  }
}
