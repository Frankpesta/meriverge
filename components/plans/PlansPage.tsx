"use client";

import { useQuery } from "convex/react";
import { Layers } from "lucide-react";
import { useState } from "react";
import { Card, EmptyState, SkeletonBlock } from "@/components/dashboard/primitives";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { api } from "@/convex/_generated/api";
import type { Service } from "@/convex/lib/validators";
import { formatUsd } from "@/lib/format";
import { cn } from "@/lib/utils";
import { SERVICE_META, SERVICES, type PlanView } from "./format";
import { InvestPanel } from "./InvestPanel";
import { PlanCard } from "./PlanCard";

// docs/05 §3 + Plans.dc.html (desktop: invest panel beside the cards) + MobilePlans.dc.html (< 1024: bottom sheet).
export function PlansPage() {
  const data = useQuery(api.plans.listActive);
  const [tab, setTab] = useState<Service | "all">("all");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [sheet, setSheet] = useState(false);

  if (data === undefined) return <SkeletonBlock className="h-[640px]" />;
  if (data.plans.length === 0) {
    return (
      <Card>
        <EmptyState icon={Layers} title="No plans available right now" body="New plans will appear here as soon as they're published." />
      </Card>
    );
  }

  const services = SERVICES.filter((s) => data.plans.some((p) => p.service === s));
  const shown = services.filter((s) => tab === "all" || s === tab);
  const selected: PlanView | null = (data.plans.find((p) => p.id === selectedId) as PlanView | undefined) ?? null;

  function pick(id: string) {
    setSelectedId(id);
    if (window.matchMedia("(max-width: 1023px)").matches) setSheet(true);
  }

  return (
    <div className="flex flex-col gap-6">
      <p className="-mt-1 text-[13px] text-mv-muted lg:hidden">
        Available to invest: <b className="text-mv-text">{formatUsd(data.withdrawableCents)}</b>
      </p>
      <div role="tablist" aria-label="Services" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
        {(["all", ...services] as const).map((s) => {
          const on = tab === s;
          return (
            <button
              key={s}
              type="button"
              role="tab"
              aria-selected={on}
              onClick={() => setTab(s)}
              className={cn(
                "shrink-0 rounded-full border px-4 py-2.5 text-sm font-semibold transition-colors",
                on ? "border-mv-text bg-mv-text text-mv-ink" : "border-white/12 text-mv-text-2 hover:border-white/30",
              )}
            >
              {s === "all" ? "All" : SERVICE_META[s].label}
            </button>
          );
        })}
      </div>

      <div className="flex items-start gap-6">
        <div className="flex min-w-0 flex-1 flex-col gap-9">
          {shown.map((s) => {
            const plans = data.plans.filter((p) => p.service === s);
            const meta = SERVICE_META[s];
            const Icon = meta.icon;
            return (
              <section key={s} aria-labelledby={`svc-${s}`} className="mv-in">
                <div className="flex items-center gap-3">
                  <span className={cn("grid size-[38px] place-items-center rounded-[11px]", meta.tint)}>
                    <Icon className="size-[19px]" style={{ color: meta.color }} aria-hidden="true" />
                  </span>
                  <h2 id={`svc-${s}`} className="m-0 font-display text-[21px] font-semibold tracking-[-0.02em]">
                    {meta.label}
                  </h2>
                  <span className="text-[13px] text-mv-dim">
                    {plans.length} plan{plans.length === 1 ? "" : "s"}
                  </span>
                </div>
                <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 2xl:grid-cols-3">
                  {plans.map((p) => (
                    <PlanCard key={p.id} plan={p} selected={p.id === selectedId} onInvest={() => pick(p.id)} />
                  ))}
                </div>
              </section>
            );
          })}
          <p className="text-xs text-mv-dim">Past or projected returns are not a guarantee of future performance. Investing involves risk.</p>
        </div>
        <div className="sticky top-6 hidden w-[340px] shrink-0 lg:block xl:w-[360px]">
          <InvestPanel key={selected?.id ?? "none"} plan={selected} withdrawableCents={data.withdrawableCents} />
        </div>
      </div>

      <Sheet open={sheet} onOpenChange={setSheet}>
        <SheetContent side="bottom" className="max-h-[92dvh] overflow-y-auto rounded-t-[24px] border-white/10 bg-mv-ink p-4 pb-[calc(16px+env(safe-area-inset-bottom))] lg:hidden">
          <SheetTitle className="sr-only">Invest in {selected?.name}</SheetTitle>
          <SheetDescription className="sr-only">Choose an amount and confirm your investment.</SheetDescription>
          <InvestPanel key={selected?.id ?? "none"} plan={selected} withdrawableCents={data.withdrawableCents} className="border-0 bg-transparent p-1" />
        </SheetContent>
      </Sheet>
    </div>
  );
}
