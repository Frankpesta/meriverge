"use client";

import { format } from "date-fns";
import { Area, AreaChart, CartesianGrid, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { formatUsd, formatUsdCompact } from "@/lib/format";
import { ChartTooltipCard } from "./ChartTooltip";

// docs/08 §6 PortfolioAreaChart: ember gradient area (38% → 0), stroke 2.6, dashed gold "invested" line,
// custom tooltip card, 4 4 horizontal grid at 6% white, 11px #7E8799 ticks, $Xk axis.
export type PortfolioPoint = { t: number; total: number; invested: number };

export function PortfolioAreaChart({ data, height = 260, compact = false }: { data: PortfolioPoint[]; height?: number; compact?: boolean }) {
  const reduced = useReducedMotion();
  const long = data.length > 120;
  return (
    <div className="w-full" style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
          <defs>
            <linearGradient id={compact ? "pvFillCompact" : "pvFill"} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FF4D5E" stopOpacity={compact ? 0.4 : 0.38} />
              <stop offset="100%" stopColor="#FF4D5E" stopOpacity={0} />
            </linearGradient>
          </defs>
          {compact ? null : <CartesianGrid strokeDasharray="4 4" vertical={false} stroke="rgba(255,255,255,0.06)" />}
          <XAxis
            dataKey="t"
            type="number"
            scale="time"
            domain={["dataMin", "dataMax"]}
            hide={compact}
            tickFormatter={(t: number) => format(t, long ? "MMM yy" : "d MMM")}
            tick={{ fill: "#7E8799", fontSize: 11 }}
            axisLine={false}
            tickLine={false}
            interval="preserveStartEnd"
            minTickGap={32}
          />
          <YAxis hide={compact} tickFormatter={(c: number) => formatUsdCompact(c)} tick={{ fill: "#7E8799", fontSize: 11 }} axisLine={false} tickLine={false} width={52} domain={[0, "auto"]} />
          <Tooltip
            cursor={{ stroke: "rgba(255,255,255,0.18)", strokeDasharray: "3 3" }}
            content={({ active, payload }) => {
              if (!active || !payload?.length) return null;
              const d = payload[0].payload as PortfolioPoint;
              return (
                <ChartTooltipCard
                  title={format(d.t, "d MMM yyyy")}
                  rows={[
                    { label: "Portfolio value", value: formatUsd(d.total), color: "#FF4D5E" },
                    { label: "Amount invested", value: formatUsd(d.invested), color: "#E8B86B" },
                  ]}
                />
              );
            }}
          />
          <Area type="monotone" dataKey="total" stroke="#FF4D5E" strokeWidth={compact ? 2.4 : 2.6} fill={`url(#${compact ? "pvFillCompact" : "pvFill"})`} dot={false} activeDot={{ r: 6, fill: "#07080C", stroke: "#FF4D5E", strokeWidth: 3 }} isAnimationActive={!reduced} />
          {compact ? null : <Line type="monotone" dataKey="invested" stroke="#E8B86B" strokeWidth={1.6} strokeDasharray="5 5" dot={false} activeDot={false} isAnimationActive={!reduced} />}
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
