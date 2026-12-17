"use client";

import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { formatUsd, formatUsdCompact } from "@/lib/format";
import { ChartTooltipCard } from "./ChartTooltip";
import { niceMax } from "./scale";

// docs/08 §6 EarningsBars: radius [6,6,0,0], current month full ember, others 38% alpha, 900 ms animation.
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function EarningsBars({ data, currentMonth, height = 220 }: { data: Array<{ month: number; cents: number }>; currentMonth: number; height?: number }) {
  const reduced = useReducedMotion();
  const rows = data.map((d) => ({ ...d, label: MONTHS[d.month] }));
  return (
    <div className="w-full" style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={rows} margin={{ top: 8, right: 4, bottom: 0, left: 0 }} barCategoryGap="22%">
          <CartesianGrid strokeDasharray="4 4" vertical={false} stroke="rgba(255,255,255,0.06)" />
          <XAxis dataKey="label" tick={{ fill: "#7E8799", fontSize: 11 }} axisLine={false} tickLine={false} interval="preserveStartEnd" />
          <YAxis domain={[0, (max: number) => niceMax(max, 100_00)]} tickCount={5} tickFormatter={(c: number) => formatUsdCompact(c)} tick={{ fill: "#7E8799", fontSize: 11 }} axisLine={false} tickLine={false} width={44} allowDecimals={false} />
          <Tooltip
            cursor={{ fill: "rgba(255,255,255,0.04)" }}
            content={({ active, payload }) => {
              if (!active || !payload?.length) return null;
              const d = payload[0].payload as (typeof rows)[number];
              return <ChartTooltipCard title={MONTHS[d.month]} rows={[{ label: "Earnings credited", value: formatUsd(d.cents), color: "#FF4D5E" }]} />;
            }}
          />
          <Bar dataKey="cents" radius={[6, 6, 0, 0]} maxBarSize={28} animationDuration={900} isAnimationActive={!reduced}>
            {rows.map((r) => (
              <Cell key={r.month} fill={r.month === currentMonth ? "#FF4D5E" : "rgba(255,77,94,0.38)"} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
