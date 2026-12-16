"use client";

import { useMutation, useQuery } from "convex/react";
import { ChevronDown, ChevronUp, Layers, Plus } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Card, EmptyState, SkeletonBlock, StatusPill } from "@/components/dashboard/primitives";
import { PAYOUT_LABEL, PER, rateText, SERVICE_META, SERVICES, termText } from "@/components/plans/format";
import { Button } from "@/components/ui/button";
import { api } from "@/convex/_generated/api";
import type { Service } from "@/convex/lib/validators";
import { toastError } from "@/lib/errors";
import { cn } from "@/lib/utils";

// docs/06 §12 + AdminPlans.dc.html table. Reorder within a service with accessible up/down buttons.
export function AdminPlansPage() {
  const plans = useQuery(api.admin.plans.list);
  const move = useMutation(api.admin.plans.move);
  const router = useRouter();
  const [service, setService] = useState<Service | "all">("all");
  const [status, setStatus] = useState<"all" | "active" | "hidden" | "retired">("all");

  if (plans === undefined) return <SkeletonBlock className="h-[520px]" />;
  const rows = plans.filter((p) => (service === "all" || p.service === service) && (status === "all" || p.status === status));

  return (
    <Card className="py-2" aria-label="All plans">
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 pb-2 pt-3.5">
        <span className="font-display text-[17px] font-semibold">All plans</span>
        <div className="flex flex-wrap items-center gap-2">
          <select aria-label="Filter by service" value={service} onChange={(e) => setService(e.target.value as Service | "all")} className="min-h-10 rounded-[10px] border border-white/12 bg-mv-ink-2 px-3 text-sm">
            <option value="all">All services</option>
            {SERVICES.map((s) => (
              <option key={s} value={s}>
                {SERVICE_META[s].label}
              </option>
            ))}
          </select>
          <select aria-label="Filter by status" value={status} onChange={(e) => setStatus(e.target.value as typeof status)} className="min-h-10 rounded-[10px] border border-white/12 bg-mv-ink-2 px-3 text-sm">
            <option value="all">All statuses</option>
            <option value="active">Active</option>
            <option value="hidden">Hidden</option>
            <option value="retired">Retired</option>
          </select>
          <Button asChild size="sm">
            <Link href="/admin/plans/new">
              <Plus aria-hidden="true" /> New plan
            </Link>
          </Button>
        </div>
      </div>
      {rows.length === 0 ? (
        <EmptyState icon={Layers} title={plans.length ? "No plans match" : "No plans yet"} body={plans.length ? undefined : "Create your first plan — it stays hidden until you make it active."} />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[860px] border-collapse text-sm">
            <thead>
              <tr className="text-left text-[11px] uppercase tracking-[0.12em] text-mv-dim">
                <th className="w-[72px] px-3 py-3 font-medium">
                  <span className="sr-only">Order</span>
                </th>
                <th className="px-2.5 py-3 font-medium">Plan</th>
                <th className="px-2.5 py-3 font-medium">Service</th>
                <th className="px-2.5 py-3 font-medium">Rate</th>
                <th className="px-2.5 py-3 font-medium">Term</th>
                <th className="px-2.5 py-3 font-medium">Payouts</th>
                <th className="px-2.5 py-3 text-right font-medium">Active investments</th>
                <th className="px-5 py-3 font-medium">Status</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((p) => {
                const meta = SERVICE_META[p.service];
                const siblings = plans.filter((x) => x.service === p.service);
                const idx = siblings.findIndex((x) => x.id === p.id);
                return (
                  <tr key={p.id} className="cursor-pointer border-t border-white/5 hover:bg-white/3" onClick={() => router.push(`/admin/plans/${p.id}`)}>
                    <td className="px-3 py-2" onClick={(e) => e.stopPropagation()}>
                      <span className="flex">
                        <button type="button" aria-label={`Move ${p.name} up`} disabled={idx <= 0} onClick={() => void move({ planId: p.id, direction: "up" }).catch(toastError)} className="grid size-8 place-items-center rounded-md text-mv-dim hover:bg-white/5 hover:text-mv-text disabled:opacity-25">
                          <ChevronUp className="size-4" aria-hidden="true" />
                        </button>
                        <button type="button" aria-label={`Move ${p.name} down`} disabled={idx >= siblings.length - 1} onClick={() => void move({ planId: p.id, direction: "down" }).catch(toastError)} className="grid size-8 place-items-center rounded-md text-mv-dim hover:bg-white/5 hover:text-mv-text disabled:opacity-25">
                          <ChevronDown className="size-4" aria-hidden="true" />
                        </button>
                      </span>
                    </td>
                    <td className="px-2.5 py-3">
                      <Link href={`/admin/plans/${p.id}`} className="font-semibold hover:underline" onClick={(e) => e.stopPropagation()}>
                        {p.name}
                      </Link>
                      <span className="block text-xs text-mv-dim">
                        {p.tier} · v{p.version}
                        {p.isPopular ? " · Popular" : ""}
                      </span>
                    </td>
                    <td className="px-2.5 py-3">
                      <span className="inline-flex items-center gap-2 text-mv-text-2">
                        <span className="size-2 rounded-full" style={{ background: meta.color }} aria-hidden="true" />
                        {meta.label}
                      </span>
                    </td>
                    <td className="px-2.5 py-3 font-mono">
                      {rateText(p.rateBps)} {PER[p.ratePeriod].replace("per ", "/ ")}
                    </td>
                    <td className="px-2.5 py-3 text-mv-muted">{termText(p.termValue, p.termUnit)}</td>
                    <td className="px-2.5 py-3 text-mv-muted">{PAYOUT_LABEL[p.payoutFrequency]}</td>
                    <td className="px-2.5 py-3 text-right font-mono">{p.activeInvestments}</td>
                    <td className="px-5 py-3">
                      <StatusPill tone={p.status === "active" ? "success" : "neutral"} className={cn(p.status === "retired" && "opacity-70")}>
                        {p.status[0].toUpperCase() + p.status.slice(1)}
                      </StatusPill>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}
