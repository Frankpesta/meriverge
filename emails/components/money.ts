// Emails format money from integer cents (CLAUDE.md rule 1).
const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", minimumFractionDigits: 2 });
export const usdFromCents = (cents: number) => usd.format(cents / 100);
export const maskMiddle = (v: string, keep = 6) => (v.length <= keep * 2 + 1 ? v : `${v.slice(0, keep)}…${v.slice(-keep)}`);
