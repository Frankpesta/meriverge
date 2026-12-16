import type { ReactNode } from "react";

// Custom tooltip card (docs/08 §6): #161A25, 10px radius.
export function ChartTooltipCard({ title, rows }: { title: ReactNode; rows: Array<{ label: string; value: ReactNode; color?: string }> }) {
  return (
    <div className="rounded-[10px] border border-white/10 bg-[#161A25] px-3 py-2.5 text-xs shadow-lg">
      <p className="mb-1.5 font-semibold text-mv-text">{title}</p>
      {rows.map((r) => (
        <p key={r.label} className="flex items-center justify-between gap-4 text-mv-text-2">
          <span className="flex items-center gap-1.5">
            {r.color ? <span className="size-2 rounded-full" style={{ background: r.color }} /> : null}
            {r.label}
          </span>
          <span className="font-mono text-mv-text">{r.value}</span>
        </p>
      ))}
    </div>
  );
}
