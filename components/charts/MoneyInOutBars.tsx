"use client";

import { format } from "date-fns";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { formatUsd, formatUsdCompact } from "@/lib/format";
import { ChartTooltipCard } from "./ChartTooltip";
import { niceMax } from "./scale";

// AdminOverview.dc.html "Money in vs money out": grouped bars, deposits signal green, withdrawals ember, radius 4.
export function MoneyInOutBars({ data, height = 260 }: { data: Array<{ t: number; depositsCents: number; withdrawalsCents: number }>; height?: number }) {
  const reduced = useReducedMotion();
  return (
    <div className="w-full" style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 4, bottom: 0, left: 0 }} barGap={2} barCategoryGap="24%">
          <CartesianGrid strokeDasharray="4 4" vertical={false} stroke="rgba(255,255,255,0.06)" />
          <XAxis dataKey="t" tickFormatter={(t: number) => format(t, "d")} tick={{ fill: "#7E8799", fontSize: 10 }} axisLine={false} tickLine={false} interval="preserveStartEnd" minTickGap={8} />
          <YAxis domain={[0, (max: number) => niceMax(max, 100_00)]} tickFormatter={(c: number) => formatUsdCompact(c)} tick={{ fill: "#7E8799", fontSize: 11 }} axisLine={false} tickLine={false} width={48} />
          <Tooltip
            cursor={{ fill: "rgba(255,255,255,0.04)" }}
            content={({ active, payload }) => {
              if (!active || !payload?.length) return null;
              const d = payload[0].payload as (typeof data)[number];
              return (
                <ChartTooltipCard
                  title={format(d.t, "EEE d MMM")}
                  rows={[
                    { label: "Deposits approved", value: formatUsd(d.depositsCents), color: "#3DDC97" },
                    { label: "Withdrawals sent", value: formatUsd(d.withdrawalsCents), color: "#FF4D5E" },
                  ]}
                />
              );
            }}
          />
          <Bar dataKey="depositsCents" fill="#3DDC97" radius={[4, 4, 0, 0]} maxBarSize={16} animationDuration={800} isAnimationActive={!reduced} />
          <Bar dataKey="withdrawalsCents" fill="#FF4D5E" radius={[4, 4, 0, 0]} maxBarSize={16} animationDuration={800} isAnimationActive={!reduced} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
