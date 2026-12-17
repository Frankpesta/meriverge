"use client";

import { Line, LineChart, ResponsiveContainer, YAxis } from "recharts";
import { useReducedMotion } from "@/hooks/useReducedMotion";

// docs/08 §6 Sparkline — tiny LineChart for stat cards (decorative: the card states the value in text).
export function Sparkline({ values, color }: { values: number[]; color: string }) {
  const reduced = useReducedMotion();
  if (values.length < 2) return <span className="block h-7 w-[84px]" aria-hidden="true" />;
  const data = values.map((v, i) => ({ i, v }));
  return (
    <div className="h-7 w-[84px]" aria-hidden="true">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 2, right: 2, bottom: 2, left: 2 }}>
          <YAxis hide domain={["dataMin", "dataMax"]} />
          <Line type="monotone" dataKey="v" stroke={color} strokeWidth={2} dot={false} isAnimationActive={!reduced} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
