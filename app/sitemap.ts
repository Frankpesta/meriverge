import type { MetadataRoute } from "next";
import { legalDocs } from "@/content/legal";

// docs/07 §1 SEO.
const SITE = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://merivergesolutions.com").replace(/\/$/, "");

export default function sitemap(): MetadataRoute.Sitemap {
  const pages = ["", "/about", "/services", "/markets", "/help", "/legal", "/sign-up", "/sign-in"];
  return [
    ...pages.map((p) => ({ url: `${SITE}${p}`, changeFrequency: "weekly" as const, priority: p === "" ? 1 : 0.7 })),
    ...legalDocs.map((d) => ({ url: `${SITE}/legal/${d.slug}`, changeFrequency: "monthly" as const, priority: 0.4 })),
  ];
}
