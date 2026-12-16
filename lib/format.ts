// Rule 1: money is integer cents; format only at the edge.
const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", minimumFractionDigits: 2 });
const usdWhole = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });

export function formatUsd(cents: number, opts: { whole?: boolean; sign?: boolean } = {}): string {
  const value = (opts.whole ? usdWhole : usd).format(Math.abs(cents) / 100);
  if (cents < 0) return `−${value}`;
  return opts.sign && cents > 0 ? `+${value}` : value;
}

/** "$12.4k" style for chart axes. */
export function formatUsdCompact(cents: number): string {
  const dollars = cents / 100;
  if (Math.abs(dollars) >= 1_000_000) return `$${(dollars / 1_000_000).toFixed(1)}m`;
  if (Math.abs(dollars) >= 1_000) return `$${(dollars / 1_000).toFixed(dollars >= 10_000 ? 0 : 1)}k`;
  return `$${dollars.toFixed(0)}`;
}

/** Parses user input like "1,250.5" into integer cents, or null if invalid. */
export function parseUsdToCents(input: string): number | null {
  const cleaned = input.replace(/[$,\s]/g, "");
  if (!/^\d+(\.\d{0,2})?$/.test(cleaned)) return null;
  const [whole, frac = ""] = cleaned.split(".");
  const cents = Number(whole) * 100 + Number(frac.padEnd(2, "0"));
  return Number.isSafeInteger(cents) ? cents : null;
}

/** Basis points → "1.4%". */
export function formatBps(bps: number): string {
  return `${(bps / 100).toLocaleString("en-US", { maximumFractionDigits: 2 })}%`;
}

/** Masks the middle of an address/hash: 0x7a3F…91cE */
export function maskMiddle(value: string, keep = 6): string {
  return value.length <= keep * 2 + 1 ? value : `${value.slice(0, keep)}…${value.slice(-keep)}`;
}
