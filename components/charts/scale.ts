/** Rounds an axis maximum up to a clean value (1, 1.5, 2, 3, 5, 7.5 × 10ⁿ), never below `floor`. */
export function niceMax(max: number, floor: number): number {
  const m = Math.max(max, floor);
  const pow = 10 ** Math.floor(Math.log10(m));
  const step = [1, 1.5, 2, 3, 5, 7.5, 10].find((s) => s * pow >= m) ?? 10;
  return step * pow;
}
