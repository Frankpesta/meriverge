import type { NextConfig } from "next";

// cacheComponents / partialPrefetching intentionally off for v1 — see docs/DECISIONS.md D4.
// Security headers + CSP are added in Phase 10 (docs/10-security.md §6).
const nextConfig: NextConfig = {
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
