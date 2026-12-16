"use client";

import { useEffect, useState } from "react";

/** Current time rounded down to the minute, ticking each minute. Passed to queries that need "now". */
export function useMinuteNow(): number {
  const round = () => Math.floor(Date.now() / 60_000) * 60_000;
  const [now, setNow] = useState(round);
  useEffect(() => {
    const t = setInterval(() => setNow(round()), 15_000);
    return () => clearInterval(t);
  }, []);
  return now;
}
