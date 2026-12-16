// Network registry (docs/04 §5, docs/10 §6): strict address + tx-hash formats and explorer links.
// Explorer URLs are built only from this fixed map — never from user input. Shared with the client via /lib/explorers.ts.

export type NetworkKey = "btc" | "ltc" | "erc20" | "bep20" | "polygon" | "arbitrum" | "base" | "trc20" | "sol";

type Network = {
  key: NetworkKey;
  label: string; // shown to users, e.g. "Tron (TRC20)"
  family: "evm" | "btc" | "ltc" | "tron" | "sol";
  address: RegExp;
  txHash: RegExp;
  tx: (hash: string) => string;
  addr: (address: string) => string;
};

const EVM_ADDRESS = /^0x[a-fA-F0-9]{40}$/;
const EVM_TX = /^0x[a-fA-F0-9]{64}$/;
const HEX64 = /^[a-fA-F0-9]{64}$/;
const BASE58 = "1-9A-HJ-NP-Za-km-z";

export const NETWORKS: Record<NetworkKey, Network> = {
  btc: {
    key: "btc",
    label: "Bitcoin",
    family: "btc",
    address: new RegExp(`^(bc1[02-9ac-hj-np-z]{11,71}|[13][${BASE58}]{25,34})$`),
    txHash: HEX64,
    tx: (h) => `https://mempool.space/tx/${h}`,
    addr: (a) => `https://mempool.space/address/${a}`,
  },
  ltc: {
    key: "ltc",
    label: "Litecoin",
    family: "ltc",
    address: new RegExp(`^(ltc1[02-9ac-hj-np-z]{11,71}|[LM3][${BASE58}]{25,34})$`),
    txHash: HEX64,
    tx: (h) => `https://litecoinspace.org/tx/${h}`,
    addr: (a) => `https://litecoinspace.org/address/${a}`,
  },
  erc20: {
    key: "erc20",
    label: "Ethereum (ERC20)",
    family: "evm",
    address: EVM_ADDRESS,
    txHash: EVM_TX,
    tx: (h) => `https://etherscan.io/tx/${h}`,
    addr: (a) => `https://etherscan.io/address/${a}`,
  },
  bep20: {
    key: "bep20",
    label: "BNB Smart Chain (BEP20)",
    family: "evm",
    address: EVM_ADDRESS,
    txHash: EVM_TX,
    tx: (h) => `https://bscscan.com/tx/${h}`,
    addr: (a) => `https://bscscan.com/address/${a}`,
  },
  polygon: {
    key: "polygon",
    label: "Polygon",
    family: "evm",
    address: EVM_ADDRESS,
    txHash: EVM_TX,
    tx: (h) => `https://polygonscan.com/tx/${h}`,
    addr: (a) => `https://polygonscan.com/address/${a}`,
  },
  arbitrum: {
    key: "arbitrum",
    label: "Arbitrum One",
    family: "evm",
    address: EVM_ADDRESS,
    txHash: EVM_TX,
    tx: (h) => `https://arbiscan.io/tx/${h}`,
    addr: (a) => `https://arbiscan.io/address/${a}`,
  },
  base: {
    key: "base",
    label: "Base",
    family: "evm",
    address: EVM_ADDRESS,
    txHash: EVM_TX,
    tx: (h) => `https://basescan.org/tx/${h}`,
    addr: (a) => `https://basescan.org/address/${a}`,
  },
  trc20: {
    key: "trc20",
    label: "Tron (TRC20)",
    family: "tron",
    address: /^T[1-9A-HJ-NP-Za-km-z]{33}$/,
    txHash: HEX64,
    tx: (h) => `https://tronscan.org/#/transaction/${h}`,
    addr: (a) => `https://tronscan.org/#/address/${a}`,
  },
  sol: {
    key: "sol",
    label: "Solana",
    family: "sol",
    address: new RegExp(`^[${BASE58}]{32,44}$`),
    txHash: new RegExp(`^[${BASE58}]{64,88}$`),
    tx: (h) => `https://solscan.io/tx/${h}`,
    addr: (a) => `https://solscan.io/account/${a}`,
  },
};

export const NETWORK_KEYS = Object.keys(NETWORKS) as NetworkKey[];

export function isNetworkKey(key: string): key is NetworkKey {
  return Object.prototype.hasOwnProperty.call(NETWORKS, key);
}

export function isValidAddress(key: string, address: string): boolean {
  return isNetworkKey(key) && NETWORKS[key].address.test(address.trim());
}

/** Normalises a pasted hash: trims, and for EVM chains adds a missing 0x and lower-cases. */
export function normaliseTxHash(key: string, hash: string): string {
  const h = hash.trim();
  if (isNetworkKey(key) && NETWORKS[key].family === "evm") {
    const withPrefix = /^0x/i.test(h) ? h : `0x${h}`;
    return withPrefix.toLowerCase();
  }
  if (isNetworkKey(key) && NETWORKS[key].family !== "sol") return h.toLowerCase();
  return h; // base58 is case-sensitive
}

export function isValidTxHash(key: string, hash: string): boolean {
  return isNetworkKey(key) && NETWORKS[key].txHash.test(normaliseTxHash(key, hash));
}

export function explorerTxUrl(key: string, hash: string): string | null {
  return isNetworkKey(key) && isValidTxHash(key, hash) ? NETWORKS[key].tx(normaliseTxHash(key, hash)) : null;
}

export function explorerAddressUrl(key: string, address: string): string | null {
  return isNetworkKey(key) && isValidAddress(key, address) ? NETWORKS[key].addr(address.trim()) : null;
}
