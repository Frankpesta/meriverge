import { expect, test } from "vitest";
import { parseUsdToCents } from "@/lib/format";

// MoneyInput shows "1,000.00" while focused; the parser must accept what it displays.
test("parses the formatted text MoneyInput displays", () => {
  expect(parseUsdToCents("1,000.00")).toBe(100_000);
  expect(parseUsdToCents("100")).toBe(10_000);
  expect(parseUsdToCents("12.5")).toBe(1_250);
  expect(parseUsdToCents("1.234")).toBeNull();
  expect(parseUsdToCents("abc")).toBeNull();
});
