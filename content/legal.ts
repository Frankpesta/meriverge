// Legal page data (Legal.dc.html). Documents live in content/legal/*.mdx.
export const legalDocs = [
  { slug: "terms", title: "Terms of service", version: "v1.0", summary: "The agreement between you and Meriverge when you open and use an account." },
  { slug: "privacy", title: "Privacy policy", version: "v1.0", summary: "What personal data we collect, why we need it and how we protect it." },
  { slug: "risk", title: "Risk disclosure", version: "v1.0", summary: "The risks of investing in digital assets, currencies, commodities and property." },
  { slug: "aml", title: "AML & KYC policy", version: "v1.0", summary: "How we verify customers and prevent money laundering and fraud." },
  { slug: "cookies", title: "Cookie policy", version: "v1.0", summary: "The cookies we use and how to control them." },
  { slug: "complaints", title: "Complaints procedure", version: "v1.0", summary: "How to raise a complaint and how we handle it." },
] as const;
export type LegalSlug = (typeof legalDocs)[number]["slug"];
/** Shown as "Last updated" on every document. */
export const legalUpdated = "17 December 2026";
/** Official register URL for "Verify on the official register" — hidden while empty. */
export const registerUrl = "";
/** Licence / certificate images in /public/legal/. Empty → the section is hidden (no placeholder paperwork). */
export const certificates: Array<{ title: string; image: string; issuer: string; href?: string }> = [];
