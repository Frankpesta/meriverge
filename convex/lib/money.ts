import { fail } from "./errors";

// Rule 1: money is integer cents. These helpers are the only arithmetic used on money.

/** Throws VALIDATION unless `n` is a safe integer (optionally ≥ 0 / > 0). */
export function assertCents(n: number, opts: { min?: number; label?: string } = {}): number {
  const label = opts.label ?? "Amount";
  if (!Number.isSafeInteger(n)) fail("VALIDATION", `${label} must be a whole number of cents.`);
  if (opts.min !== undefined && n < opts.min) fail("VALIDATION", `${label} is too small.`);
  return n;
}

/** Sum of cents, each asserted. */
export function sumCents(...values: number[]): number {
  let total = 0;
  for (const value of values) total += assertCents(value);
  return assertCents(total);
}

/** floor(cents * bps / 10_000) — basis points of an amount, rounded down (platform keeps the remainder). */
export function bpsOf(cents: number, bps: number): number {
  assertCents(cents);
  if (!Number.isSafeInteger(bps)) fail("VALIDATION", "Rate must be whole basis points.");
  // BigInt avoids precision loss on large principals.
  return Number((BigInt(cents) * BigInt(bps)) / BigInt(10_000));
}

/** Upper sanity cap for a single deposit: $10,000,000.00 */
export const MAX_SINGLE_AMOUNT_CENTS = 1_000_000_000;
