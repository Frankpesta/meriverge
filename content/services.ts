// Products & services copy (Services.dc.html). Trend lines are decorative and labelled "Illustrative trend".
export const markets = [
  { name: "Forex", tag: "FOREIGN EXCHANGE", desc: "Trade the world’s most liquid market — major, minor and exotic currency pairs, around the clock on weekdays.", chips: ["EUR/USD", "GBP/USD", "USD/JPY", "AUD/USD", "USD/NGN"], line: "M0 220 L60 200 L120 210 L180 150 L240 170 L300 110 L360 120 L400 80" },
  { name: "Crypto", tag: "DIGITAL ASSETS", desc: "Bitcoin, Ethereum, Solana, XRP and other leading digital assets.", chips: ["BTC", "ETH", "SOL", "XRP", "USDT"], line: "M0 250 L50 230 L100 260 L150 170 L200 190 L250 120 L300 150 L350 70 L400 50" },
  { name: "Metals", tag: "PRECIOUS METALS", desc: "Gold, silver and platinum — the classic hedge against inflation and currency risk.", chips: ["XAU", "XAG", "XPT", "XPD"], line: "M0 200 L80 190 L160 180 L240 150 L320 140 L400 110" },
  { name: "Energy", tag: "COMMODITIES", desc: "Exposure to crude oil and natural gas, markets driven by global supply and demand.", chips: ["WTI", "BRENT", "NAT GAS"], line: "M0 160 L60 200 L120 140 L180 190 L240 120 L300 160 L360 100 L400 130" },
  { name: "Real estate", tag: "PROPERTY", desc: "Participate in income-generating residential and commercial property without buying a whole building.", chips: ["Residential", "Commercial", "Short-let"], line: "M0 240 L100 220 L200 190 L300 160 L400 120" },
];
export const services = [
  { n: "01", span: "md:col-span-3", tone: "dark", t: "Asset management", d: "In fast-moving markets, disciplined asset management protects long-term growth. Our traders build and rebalance your portfolio around your risk profile.", icon: "M4 20V10m6 10V4m6 16v-8m4 8H2" },
  { n: "02", span: "md:col-span-3", tone: "light", t: "Stocks & shares", d: "Listed equities and ETFs with research that explains every position, so you understand what you own and why.", icon: "M3 3v18h18M7 15l4-4 3 3 6-7" },
  { n: "03", span: "md:col-span-2", tone: "light", t: "Retirement planning", d: "Long-horizon plans that grow steadily and protect what you have built.", icon: "M12 21a9 9 0 110-18 9 9 0 010 18zM12 7v5l3 3" },
  { n: "04", span: "md:col-span-2", tone: "crimson", t: "Market insights", d: "Signals and analysis from our desk, delivered in plain language.", icon: "M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 15a3 3 0 100-6 3 3 0 000 6z" },
  { n: "05", span: "md:col-span-2", tone: "light", t: "EV charging spots", d: "Own a stake in charging infrastructure and share its revenue.", icon: "M13 2L4 14h7l-1 8 9-12h-7z" },
] as const;
export const evSteps = [
  { n: "1", t: "Choose a spot plan", d: "Pick a plan in your dashboard — each maps to capacity at a charging location." },
  { n: "2", t: "Drivers charge", d: "Every session at that location generates revenue, tracked by the station operator." },
  { n: "3", t: "You get your share", d: "Your portion is credited to your account on the plan’s payout schedule." },
];
