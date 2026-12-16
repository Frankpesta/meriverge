"use client";

import { usePaginatedQuery, useQuery } from "convex/react";
import { formatDistanceToNowStrict } from "date-fns";
import { IdCard } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Card, EmptyState, SkeletonBlock } from "@/components/dashboard/primitives";
import { Button } from "@/components/ui/button";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { ADDRESS_DOC_LABEL, ID_DOC_LABEL } from "@/convex/lib/labels";
import { cn } from "@/lib/utils";
import { KycReviewPanel } from "./KycReviewPanel";

// docs/06 §4 + AdminKyc.dc.html: tabs with counts, queue list; desktop (≥ 1280) shows the review panel beside the
// list and auto-advances; smaller screens navigate to /admin/kyc/[id].
type Status = "pending" | "approved" | "rejected";
const fmt = (n: number) => (n >= 1000 ? "999+" : String(n));

export function KycQueue() {
  const [status, setStatus] = useState<Status>("pending");
  const [selected, setSelected] = useState<Id<"kycSubmissions"> | null>(null);
  const counts = useQuery(api.admin.kyc.counts);
  const { results, status: pageStatus, loadMore } = usePaginatedQuery(api.admin.kyc.list, { status }, { initialNumItems: 25 });
  const current = selected && results.some((r) => r.id === selected) ? selected : (results[0]?.id ?? null);

  return (
    <div className="flex flex-col items-start gap-5 xl:flex-row">
      <Card className="w-full min-w-0 p-4 xl:w-auto xl:flex-[1_1_300px]" aria-label="Queue">
        <div role="tablist" aria-label="Status" className="flex gap-1.5 rounded-xl bg-white/4 p-1">
          {(["pending", "approved", "rejected"] as const).map((s) => (
            <button
              key={s}
              type="button"
              role="tab"
              aria-selected={status === s}
              onClick={() => {
                setStatus(s);
                setSelected(null);
              }}
              className={cn(
                "flex-1 rounded-[9px] px-2 py-2 text-[13px] font-semibold capitalize",
                status === s ? "bg-mv-crimson text-white" : "text-mv-muted hover:text-mv-text",
              )}
            >
              {s}
              {counts ? ` · ${fmt(counts[s])}` : ""}
            </button>
          ))}
        </div>

        <div className="mt-3 flex flex-col gap-2">
          {pageStatus === "LoadingFirstPage" ? (
            <>
              <SkeletonBlock className="h-16" />
              <SkeletonBlock className="h-16" />
            </>
          ) : results.length === 0 ? (
            <EmptyState icon={IdCard} title={status === "pending" ? "Queue is clear" : `No ${status} submissions`} body={status === "pending" ? "New submissions appear here automatically." : undefined} />
          ) : (
            results.map((r) => {
              const inner = (
                <>
                  <span className="grid size-[38px] shrink-0 place-items-center rounded-full bg-mv-surface-3 text-[13px] font-bold text-mv-rose">
                    {r.user.initials}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold">{r.user.name}</span>
                    <span className="mt-0.5 block truncate text-xs text-mv-dim">
                      {ID_DOC_LABEL[r.idDocType].split(" (")[0]} · {ADDRESS_DOC_LABEL[r.addressDocType]}
                    </span>
                  </span>
                  <span className="shrink-0 text-[11px] text-mv-dim">{formatDistanceToNowStrict(r.reviewedAt ?? r.submittedAt)}</span>
                </>
              );
              const on = r.id === current;
              const cls = cn(
                "flex w-full items-center gap-3 rounded-[14px] border p-3 text-left transition-colors hover:bg-white/3",
                on ? "border-mv-crimson/50 bg-mv-crimson/8" : "border-transparent",
              );
              return (
                <div key={r.id}>
                  <Link href={`/admin/kyc/${r.id}`} className={cn(cls, "xl:hidden")}>
                    {inner}
                  </Link>
                  <button type="button" aria-pressed={on} onClick={() => setSelected(r.id)} className={cn(cls, "hidden xl:flex")}>
                    {inner}
                  </button>
                </div>
              );
            })
          )}
          {pageStatus === "CanLoadMore" ? (
            <Button variant="ghost" size="sm" onClick={() => loadMore(25)}>
              Load more
            </Button>
          ) : null}
        </div>
      </Card>

      <div className="hidden w-full min-w-0 xl:block xl:flex-[2.4_1_560px]">
        {current ? (
          <KycReviewPanel
            key={current}
            submissionId={current}
            onDone={(nextId) => setSelected(status === "pending" ? nextId : current)}
          />
        ) : pageStatus !== "LoadingFirstPage" ? (
          <Card>
            <EmptyState icon={IdCard} title="Nothing selected" body="Pick a submission from the queue to review it." />
          </Card>
        ) : null}
      </div>
    </div>
  );
}
