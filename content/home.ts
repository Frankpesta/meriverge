// Home page copy (docs/07 §2, Main.dc.html). Edit freely — components read from here.
export const hero = {
  eyebrow: "Now onboarding our founding investors",
  sub: "One secure account for crypto, forex, metals, energy and real estate — with real-time market data behind every decision.",
  trust: ["KYC-verified accounts", "2FA on every sign-in", "Human support, every day"],
};

export const securityNotice = {
  title: "Your security comes first",
  body: "Meriverge staff will never ask for your password, 2FA code or wallet seed phrase. Deposits and withdrawals happen only inside your dashboard — never through a link sent in chat.",
};

export const about = {
  title: "A registered investment firm, built for the long run.",
  body: "Meriverge brings forex, digital assets, precious metals, energy and real estate under one roof. Our traders and analysts manage portfolios with clear reporting, so you always know where your money is and how it is performing.",
};

export const assets = [
  { name: "Forex", tag: "FX", desc: "Major, minor and exotic currency pairs.", icon: "M3 17l5-5 4 4 8-8M15 8h5v5" },
  { name: "Crypto", tag: "DIGITAL", desc: "BTC, ETH, SOL, XRP and more.", icon: "M9 7h5a3 3 0 010 6H9zm0 6h6a3 3 0 010 6H9zM9 5v16M12 5V3m0 18v-2" },
  { name: "Metals", tag: "XAU · XAG", desc: "Gold, silver and platinum.", icon: "M3 19l3-7h12l3 7zM7 12l2-5h6l2 5" },
  { name: "Energy", tag: "OIL · GAS", desc: "Crude oil and natural gas.", icon: "M12 3c3 4 6 7 6 11a6 6 0 01-12 0c0-2 1-4 3-6 0 3 1 4 3 4 0-3-1-6 0-9z" },
  { name: "Real estate", tag: "PROPERTY", desc: "Income-generating property.", icon: "M3 21V10l9-6 9 6v11M9 21v-6h6v6" },
];

export const services = [
  { n: "01", t: "Asset management", d: "A portfolio built and rebalanced by our traders around your risk profile, with clear reporting.", icon: "M4 20V10m6 10V4m6 16v-8m4 8H2" },
  { n: "02", t: "Stocks & shares", d: "Access to listed equities and ETFs, with research that helps you understand every position.", icon: "M3 3v18h18M7 15l4-4 3 3 6-7" },
  { n: "03", t: "Retirement planning", d: "Long-horizon plans that grow steadily and protect what you have built for later life.", icon: "M12 21a9 9 0 110-18 9 9 0 010 18zM12 7v5l3 3" },
];

export const ev = {
  title: "Own a spot in the charging network.",
  body: "As electric vehicles go mainstream, demand for charging infrastructure keeps climbing. Buy a stake in a charging spot and share in the revenue it generates.",
};

export const steps = [
  { n: "1", t: "Create & verify", d: "Sign up, confirm your email and complete identity verification in minutes." },
  { n: "2", t: "Fund & choose a plan", d: "Deposit from your dashboard and pick the plan that fits your budget and goals." },
  { n: "3", t: "Track & withdraw", d: "Follow performance in real time and withdraw to your wallet from your dashboard." },
];

// D59: only features the platform actually has.
export const trust = [
  { t: "Identity verification", d: "Every account passes KYC before it can deposit.", icon: "M16 11a4 4 0 10-8 0 4 4 0 008 0zM4 21c1-4 4-6 8-6s7 2 8 6" },
  { t: "Two-factor sign-in", d: "Authenticator-app codes protect every login.", icon: "M7 11V8a5 5 0 0110 0v3M5 11h14v10H5zM12 15v2" },
  { t: "Encrypted in transit", d: "Every page and API call runs over TLS.", icon: "M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6z" },
  { t: "Reviewed withdrawals", d: "Each request is checked by our team, with 2FA and email updates.", icon: "M4 12h16M14 6l6 6-6 6" },
  { t: "Human support", d: "Open a ticket from your dashboard and a real person replies.", icon: "M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2M12 11a4 4 0 100-8 4 4 0 000 8z" },
  { t: "Full history", d: "Every movement has a reference and a before/after balance.", icon: "M6 3h9l4 4v14H6zM9 12h7M9 16h7" },
];

export const exchanges = ["Binance", "Coinbase", "Kraken", "Bybit", "OKX", "Crypto.com"];
