import { describe, expect, test } from "vitest";
import { explorerTxUrl, isValidAddress, isValidTxHash, normaliseTxHash } from "./explorers";

describe("network validation", () => {
  test("addresses", () => {
    expect(isValidAddress("erc20", "0x7a3F00000000000000000000000000000000091c")).toBe(true);
    expect(isValidAddress("erc20", "0x123")).toBe(false);
    expect(isValidAddress("trc20", "TQ9uKx9fYb3n1yJ8Ww2v5d4q7sRm1aB2cD")).toBe(true);
    expect(isValidAddress("trc20", "0x7a3F00000000000000000000000000000000091c")).toBe(false);
    expect(isValidAddress("btc", "bc1qar0srrr7xfkvy5l643lydnw9re59gtzzwf5mdq")).toBe(true);
    expect(isValidAddress("btc", "1BvBMSEYstWetqTFn5Au4m4GFg7xJaNVN2")).toBe(true);
    expect(isValidAddress("sol", "7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU")).toBe(true);
    expect(isValidAddress("nope", "anything")).toBe(false);
  });

  test("tx hashes, including EVM normalisation", () => {
    const evm = "AB".repeat(32);
    expect(normaliseTxHash("erc20", evm)).toBe(`0x${"ab".repeat(32)}`);
    expect(isValidTxHash("erc20", evm)).toBe(true);
    expect(isValidTxHash("trc20", "c".repeat(64))).toBe(true);
    expect(isValidTxHash("trc20", "c".repeat(63))).toBe(false);
    expect(isValidTxHash("sol", "5".repeat(87))).toBe(true);
    expect(isValidTxHash("btc", "<script>")).toBe(false);
  });

  test("explorer links only for valid input", () => {
    expect(explorerTxUrl("erc20", "ab".repeat(32))).toBe(`https://etherscan.io/tx/0x${"ab".repeat(32)}`);
    expect(explorerTxUrl("erc20", "javascript:alert(1)")).toBeNull();
  });
});
