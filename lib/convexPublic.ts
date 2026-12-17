"use client";

import { ConvexHttpClient } from "convex/browser";

// Marketing pages have no Convex provider (they stay static); forms call public actions over HTTP.
let client: ConvexHttpClient | null = null;
export function publicConvex(): ConvexHttpClient {
  if (!client) client = new ConvexHttpClient(process.env.NEXT_PUBLIC_CONVEX_URL!);
  return client;
}
