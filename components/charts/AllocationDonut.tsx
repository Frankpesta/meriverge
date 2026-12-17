"use client";

import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import { SERVICE_META } from "@/components/plans/format";
import type { Service } from "@/convex/lib/validators";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { formatUsd } from "@/lib/format";
import { ChartTooltipCard } from "./ChartTooltip";

// docs/08 §6 AllocationDonut. Slice order is FIXED (validated with the dataviz CVD checks — D47) and colour follows
// the service, never its rank. The legend list (name · amount · %) is always shown and doubles as the table view.
export const ALLOCATION_ORDER: Service[] = ["crypto", "retirement", "metals", "forex", "energy", "real_estate", "ev_charging"];

export function AllocationDonut({ data, centerLabel = "Invested", size = 210 }: { data: Array<{ service: Service; cents: number }>; centerLabel?: string; size?: number }) {
  const reduced = useReducedMotion();
  const rows = ALLOCATION_ORDER.map((s) => ({ service: s, cents: data.find((d) => d.service === s)?.cents ?? 0 })).filter((r) => r.cents > 0);
  const total = rows.reduce((s, r) => s + r.cents, 0);
  return (
    <div>
      <div className="relative mx-auto" style={{ width: size, height: size }}>
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={rows.length ? rows : [{ service: "none", cents: 1 }]}
              dataKey="cents"
              nameKey="service"
              innerRadius="70%"
              outerRadius="100%"
              paddingAngle={rows.length > 1 ? 2 : 0}
              cornerRadius={4}
              stroke="#0E1118"
              strokeWidth={2}
              startAngle={90}
              endAngle={-270}
              isAnimationActive={!reduced}
            >
              {(rows.length ? rows : [{ service: "none" as const }]).map((r) => (
                <Cell key={r.service} fill={r.service === "none" ? "rgba(255,255,255,0.05)" : SERVICE_META[r.service as Service].color} />
              ))}
            </Pie>
            {rows.length ? (
              <Tooltip
                content={({ active, payload }) => {
                  if (!active || !payload?.length) return null;
                  const r = payload[0].payload as { service: Service; cents: number };
                  return <ChartTooltipCard title={SERVICE_META[r.service].label} rows={[{ label: "Invested", value: `${formatUsd(r.cents)} · ${Math.round((r.cents / total) * 100)}%`, color: SERVICE_META[r.service].color }]} />;
                }}
              />
            ) : null}
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
          <div>
            <p className="text-xs text-mv-muted">{centerLabel}</p>
            <p className="mt-0.5 font-display text-[22px] font-semibold tabular">{formatUsd(total, { whole: true })}</p>
          </div>
        </div>
      </div>
      {rows.length ? (
        <ul className="mt-[22px] flex flex-col gap-[11px]" aria-label="Allocation by service">
          {rows.map((r) => (
            <li key={r.service} className="flex items-center gap-2.5 text-[13px]">
              <span className="size-2.5 shrink-0 rounded-[3px]" style={{ background: SERVICE_META[r.service].color }} aria-hidden="true" />
              <span className="flex-1 text-mv-text-2">{SERVICE_META[r.service].label}</span>
              <span className="font-mono text-mv-muted tabular">{formatUsd(r.cents, { whole: true })}</span>
              <span className="w-10 text-right font-semibold tabular">{Math.round((r.cents / total) * 100)}%</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-5 text-center text-sm text-mv-muted">No active plans yet.</p>
      )}
    </div>
  );
}
