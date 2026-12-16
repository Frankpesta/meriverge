"use client";

import { useEffect, useState } from "react";
import type { MarketResponse } from "@/app/api/market/route";

/** Client price feed from /api/market (refreshes every 60 s). `null` until loaded or when unavailable. */
export function useMarket(): MarketResponse | null {
  const [data, setData] = useState<MarketResponse | null>(null);
  useEffect(() => {
    let alive = true;
    const load = () =>
      fetch("/api/market")
        .then((r) => r.json() as Promise<MarketResponse>)
        .then((d) => alive && setData(d.ok ? d : null))
        .catch(() => alive && setData(null));
    void load();
    const t = setInterval(load, 60_000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, []);
  return data;
}
