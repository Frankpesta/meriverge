import type { MetadataRoute } from "next";

const SITE = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://merivergesolutions.com").replace(/\/$/, "");

// docs/07 §1: keep the app areas out of search engines.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/dashboard", "/admin", "/api/", "/unsubscribe", "/r/"] }],
    sitemap: `${SITE}/sitemap.xml`,
  };
}
