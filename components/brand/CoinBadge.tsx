import { cn } from "@/lib/utils";

// Coloured circle with the coin symbol (docs/08 §9; colours from docs/design/Deposit.dc.html).
const COINS: Record<string, { symbol: string; className: string }> = {
  BTC: { symbol: "₿", className: "bg-mv-amber" },
  ETH: { symbol: "Ξ", className: "bg-mv-coin-eth" },
  USDT: { symbol: "₮", className: "bg-mv-signal" },
  USDC: { symbol: "$", className: "bg-mv-blue" },
  BNB: { symbol: "B", className: "bg-mv-coin-bnb" },
  SOL: { symbol: "S", className: "bg-mv-violet" },
  XRP: { symbol: "X", className: "bg-mv-teal" },
  LTC: { symbol: "Ł", className: "bg-mv-muted" },
  TRX: { symbol: "T", className: "bg-mv-ember" },
};

export function CoinBadge({ coin, size = 36, className }: { coin: string; size?: number; className?: string }) {
  const key = coin.trim().toUpperCase();
  const meta = COINS[key] ?? { symbol: key.slice(0, 1), className: "bg-mv-muted" };
  return (
    <span
      aria-hidden="true"
      className={cn("grid shrink-0 place-items-center rounded-full font-bold text-mv-ink", meta.className, className)}
      style={{ width: size, height: size, fontSize: Math.round(size * 0.39) }}
    >
      {meta.symbol}
    </span>
  );
}
