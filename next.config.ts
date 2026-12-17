import createMDX from "@next/mdx";
import type { NextConfig } from "next";

// cacheComponents / partialPrefetching intentionally off for v1 — see docs/DECISIONS.md D4.
// Security headers + CSP are added in Phase 10 (docs/10-security.md §6).
const nextConfig: NextConfig = {
  pageExtensions: ["ts", "tsx", "md", "mdx"],
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

// Legal documents are MDX (content/legal/*.mdx, docs/07 §2). No remark/rehype plugins, so it works with Turbopack.
const withMDX = createMDX({});

export default withMDX(nextConfig);
