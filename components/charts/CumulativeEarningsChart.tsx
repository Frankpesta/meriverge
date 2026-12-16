"use client";

import { format } from "date-fns";
import { Area, AreaChart, CartesianGrid, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { formatUsd, formatUsdCompact } from "@/lib/format";
import { ChartTooltipCard } from "./ChartTooltip";

// docs/05 §6: cumulative earnings — actual (solid, gradient) vs projected (dashed).
export function CumulativeEarningsChart({ schedule, startAt }: { schedule: Array<{ at: number; cents: number; paidAt?: number }>; startAt: number }) {
  const reduced = useReducedMotion();
  let projected = 0;
  let actual = 0;
  let lastPaid = true;
  const data = [{ t: startAt, projected: 0, actual: 0 as number | null }];
  for (const p of schedule) {
    projected += p.cents;
    if (p.paidAt !== undefined && lastPaid) actual += p.cents;
    else lastPaid = false;
    data.push({ t: p.at, projected, actual: lastPaid ? actual : null });
  }
  return (
    <div className="h-[220px] w-full sm:h-[240px]">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
          <defs>
            <linearGradient id="earnFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#3DDC97" stopOpacity={0.38} />
              <stop offset="100%" stopColor="#3DDC97" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="4 4" vertical={false} stroke="rgba(255,255,255,0.06)" />
          <XAxis dataKey="t" type="number" domain={["dataMin", "dataMax"]} scale="time" tickFormatter={(t: number) => format(t, "MMM yy")} tick={{ fill: "#7E8799", fontSize: 11 }} axisLine={false} tickLine={false} interval="preserveStartEnd" minTickGap={28} />
          <YAxis tickFormatter={(c: number) => formatUsdCompact(c)} tick={{ fill: "#7E8799", fontSize: 11 }} axisLine={false} tickLine={false} width={48} />
          <Tooltip
            cursor={{ stroke: "rgba(255,255,255,0.15)" }}
            content={({ active, payload }) => {
              if (!active || !payload?.length) return null;
              const d = payload[0].payload as (typeof data)[number];
              return (
                <ChartTooltipCard
                  title={format(d.t, "d MMM yyyy")}
                  rows={[
                    ...(d.actual !== null ? [{ label: "Paid", value: formatUsd(d.actual), color: "#3DDC97" }] : []),
                    { label: "Projected", value: formatUsd(d.projected), color: "#E8B86B" },
                  ]}
                />
              );
            }}
          />
          <Line type="monotone" dataKey="projected" stroke="#E8B86B" strokeWidth={1.6} strokeDasharray="5 5" dot={false} isAnimationActive={!reduced} />
          <Area type="monotone" dataKey="actual" stroke="#3DDC97" strokeWidth={2.6} fill="url(#earnFill)" connectNulls={false} dot={false} isAnimationActive={!reduced} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
