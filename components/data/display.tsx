"use client";

import { Check, Copy, ExternalLink } from "lucide-react";
import { useState, type ReactNode } from "react";
import { toast } from "sonner";
import { explorerAddressUrl, explorerTxUrl } from "@/lib/explorers";
import { formatUsd, maskMiddle } from "@/lib/format";
import { cn } from "@/lib/utils";

// Data display components (docs/08 §5): CopyButton, RefCode, HashLink, AmountText, KeyValueList, Timeline.

export function CopyButton({ value, label, toastText, className }: { value: string; label: string; toastText?: string; className?: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      aria-label={label}
      className={cn("grid size-11 shrink-0 place-items-center rounded-xl border border-white/12 bg-white/4 text-mv-text hover:bg-white/8", className)}
      onClick={() =>
        void navigator.clipboard.writeText(value).then(() => {
          setDone(true);
          toast.success(toastText ?? "Copied");
          setTimeout(() => setDone(false), 1500);
        })
      }
    >
      {done ? <Check className="size-[18px] text-mv-signal" aria-hidden="true" /> : <Copy className="size-[18px]" aria-hidden="true" />}
    </button>
  );
}

export function RefCode({ value, className }: { value: string; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 font-mono text-[13px] tabular", className)}>
      {value}
      <button
        type="button"
        aria-label={`Copy reference ${value}`}
        className="grid size-7 place-items-center rounded-md text-mv-dim hover:bg-white/5 hover:text-mv-text"
        onClick={() => void navigator.clipboard.writeText(value).then(() => toast.success("Reference copied"))}
      >
        <Copy className="size-3.5" aria-hidden="true" />
      </button>
    </span>
  );
}

/** Truncated hash/address + copy + explorer link (built only from lib/explorers.ts). */
export function HashLink({ value, networkKey, kind = "tx", keep = 8 }: { value: string; networkKey: string; kind?: "tx" | "address"; keep?: number }) {
  const href = kind === "tx" ? explorerTxUrl(networkKey, value) : explorerAddressUrl(networkKey, value);
  return (
    <span className="inline-flex min-w-0 items-center gap-1">
      <span className="truncate font-mono text-[13px]" title={value}>
        {maskMiddle(value, keep)}
      </span>
      <button
        type="button"
        aria-label={kind === "tx" ? "Copy transaction hash" : "Copy address"}
        className="grid size-7 shrink-0 place-items-center rounded-md text-mv-dim hover:bg-white/5 hover:text-mv-text"
        onClick={() => void navigator.clipboard.writeText(value).then(() => toast.success("Copied"))}
      >
        <Copy className="size-3.5" aria-hidden="true" />
      </button>
      {href ? (
        <a
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="View on block explorer"
          className="grid size-7 shrink-0 place-items-center rounded-md text-mv-rose hover:bg-white/5"
        >
          <ExternalLink className="size-3.5" aria-hidden="true" />
        </a>
      ) : null}
    </span>
  );
}

export function AmountText({ cents, sign = false, className }: { cents: number; sign?: boolean; className?: string }) {
  return (
    <span className={cn("font-mono tabular", sign && cents > 0 && "text-mv-signal", sign && cents < 0 && "text-mv-danger", className)}>
      {formatUsd(cents, { sign })}
    </span>
  );
}

export function KeyValueList({ rows, className }: { rows: Array<[string, ReactNode]>; className?: string }) {
  return (
    <dl className={cn("flex flex-col divide-y divide-white/5", className)}>
      {rows.map(([k, v]) => (
        <div key={k} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-3">
          <dt className="text-[13px] text-mv-muted">{k}</dt>
          <dd className="min-w-0 max-w-full text-right text-sm">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

export type TimelineStep = { label: string; at?: number; state: "done" | "current" | "todo" | "failed"; note?: string };

export function Timeline({ steps, formatAt }: { steps: TimelineStep[]; formatAt: (ms: number) => string }) {
  const dot = { done: "border-mv-signal bg-mv-signal/15", current: "border-mv-gold bg-mv-gold/15", todo: "border-white/15 bg-transparent", failed: "border-mv-danger bg-mv-danger/15" } as const;
  return (
    <ol className="flex flex-col">
      {steps.map((s, i) => (
        <li key={s.label} className="relative flex gap-3.5 pb-5 last:pb-0">
          {i < steps.length - 1 ? <span className="absolute left-[11px] top-7 h-[calc(100%-24px)] w-px bg-white/10" aria-hidden="true" /> : null}
          <span className={cn("mt-0.5 size-6 shrink-0 rounded-full border-2", dot[s.state])} aria-hidden="true" />
          <span className="min-w-0">
            <span className={cn("block text-sm font-semibold", s.state === "todo" && "text-mv-dim")}>{s.label}</span>
            {s.at ? <span className="block text-xs text-mv-dim">{formatAt(s.at)}</span> : null}
            {s.note ? <span className="mt-1 block text-[13px] text-mv-text-3">{s.note}</span> : null}
          </span>
        </li>
      ))}
    </ol>
  );
}

export function depositTone(status: string): "pending" | "success" | "danger" | "neutral" {
  return status === "pending" ? "pending" : status === "deposited" || status === "completed" ? "success" : status === "rejected" ? "danger" : "neutral";
}

export const DEPOSIT_LABEL: Record<string, string> = { pending: "Pending", deposited: "Deposited", rejected: "Rejected", cancelled: "Cancelled" };
