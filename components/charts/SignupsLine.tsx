"use client";

import { format } from "date-fns";
import { Area, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { ChartTooltipCard } from "./ChartTooltip";

// AdminOverview.dc.html "Sign-ups & verifications": blue area for sign-ups, gold line for KYC approvals.
export function SignupsLine({ data, height = 200 }: { data: Array<{ t: number; newUsers: number; kycApproved: number }>; height?: number }) {
  const reduced = useReducedMotion();
  return (
    <div className="w-full" style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
          <defs>
            <linearGradient id="suFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#7AA2FF" stopOpacity={0.3} />
              <stop offset="100%" stopColor="#7AA2FF" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="4 4" vertical={false} stroke="rgba(255,255,255,0.06)" />
          <XAxis dataKey="t" tickFormatter={(t: number) => format(t, "d MMM")} tick={{ fill: "#7E8799", fontSize: 10 }} axisLine={false} tickLine={false} interval="preserveStartEnd" minTickGap={24} />
          <YAxis allowDecimals={false} domain={[0, (max: number) => Math.max(max, 4)]} tick={{ fill: "#7E8799", fontSize: 11 }} axisLine={false} tickLine={false} width={28} />
          <Tooltip
            cursor={{ stroke: "rgba(255,255,255,0.18)", strokeDasharray: "3 3" }}
            content={({ active, payload }) => {
              if (!active || !payload?.length) return null;
              const d = payload[0].payload as (typeof data)[number];
              return (
                <ChartTooltipCard
                  title={format(d.t, "EEE d MMM")}
                  rows={[
                    { label: "Sign-ups", value: d.newUsers, color: "#7AA2FF" },
                    { label: "KYC approved", value: d.kycApproved, color: "#E8B86B" },
                  ]}
                />
              );
            }}
          />
          <Area type="monotone" dataKey="newUsers" stroke="#7AA2FF" strokeWidth={2.4} fill="url(#suFill)" dot={false} isAnimationActive={!reduced} />
          <Line type="monotone" dataKey="kycApproved" stroke="#E8B86B" strokeWidth={2.4} dot={false} isAnimationActive={!reduced} />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}
