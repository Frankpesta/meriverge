"use client";

import { useMutation, useQuery } from "convex/react";
import { format } from "date-fns";
import { ArrowLeft, History } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Card, CardTitle, SkeletonBlock, StatusPill } from "@/components/dashboard/primitives";
import { FieldError, FieldLabel, SelectInput, TextInput } from "@/components/forms/fields";
import { MoneyInput } from "@/components/forms/MoneyInput";
import { PAYOUT_LABEL, SERVICE_META, SERVICES } from "@/components/plans/format";
import { PlanCard } from "@/components/plans/PlanCard";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import type { PayoutFrequency, RatePeriod, Service, TermUnit } from "@/convex/lib/validators";
import { errorInfo, toastError } from "@/lib/errors";
import { formatUsd } from "@/lib/format";
import { computeSchedule, validatePlanTerms } from "@/lib/schedule";
import { ConfirmDialog } from "./ConfirmDialog";

// docs/06 §12 + AdminPlans.dc.html editor with live card preview and $1,000 projection.

type Form = {
  service: Service;
  tier: string;
  name: string;
  description: string;
  rate: string; // percent text, e.g. "1.4"
  ratePeriod: RatePeriod;
  termValue: string;
  termUnit: TermUnit;
  minCents: number | null;
  maxCents: number | null;
  payoutFrequency: PayoutFrequency;
  isPopular: boolean;
  allowAutoReinvest: boolean;
  active: boolean;
};

const EMPTY: Form = {
  service: "crypto",
  tier: "",
  name: "",
  description: "",
  rate: "",
  ratePeriod: "month",
  termValue: "12",
  termUnit: "months",
  minCents: 100_00,
  maxCents: 10_000_00,
  payoutFrequency: "monthly",
  isPopular: false,
  allowAutoReinvest: true,
  active: false,
};

const toBps = (rate: string) => Math.round(Number(rate) * 100);

function Editor({ planId, initial, version, status, activeInvestments }: { planId?: Id<"plans">; initial: Form; version?: number; status?: "active" | "hidden" | "retired"; activeInvestments?: number }) {
  const create = useMutation(api.admin.plans.create);
  const update = useMutation(api.admin.plans.update);
  const setStatus = useMutation(api.admin.plans.setStatus);
  const router = useRouter();
  const [f, setF] = useState<Form>(initial);
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [dialog, setDialog] = useState<"retired" | "hidden" | "active" | null>(null);
  const [startAt] = useState(() => Date.now());
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setF((x) => ({ ...x, [k]: v }));

  const terms = {
    rateBps: toBps(f.rate),
    ratePeriod: f.ratePeriod,
    termValue: Number(f.termValue),
    termUnit: f.termUnit,
    payoutFrequency: f.payoutFrequency,
  };
  const problems = validatePlanTerms({ ...terms, minCents: f.minCents ?? 0, maxCents: f.maxCents ?? 0 });
  const termsChanged =
    !!planId &&
    (terms.rateBps !== toBps(initial.rate) ||
      f.ratePeriod !== initial.ratePeriod ||
      f.termValue !== initial.termValue ||
      f.termUnit !== initial.termUnit ||
      f.payoutFrequency !== initial.payoutFrequency ||
      f.minCents !== initial.minCents ||
      f.maxCents !== initial.maxCents ||
      f.service !== initial.service ||
      f.tier !== initial.tier ||
      f.name !== initial.name ||
      f.allowAutoReinvest !== initial.allowAutoReinvest);

  const projection = useMemo(() => {
    if (problems.length) return null;
    try {
      return computeSchedule(terms, 1_000_00, startAt);
    } catch {
      return null;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [problems.length, terms.rateBps, terms.ratePeriod, terms.termValue, terms.termUnit, terms.payoutFrequency, startAt]);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!f.tier.trim() || !f.name.trim()) return setError("Tier label and plan name are required.");
    if (problems.length) return setError(problems.join(" "));
    setBusy(true);
    setError(undefined);
    const payload = {
      service: f.service,
      tier: f.tier,
      name: f.name,
      description: f.description || undefined,
      ...terms,
      minCents: f.minCents!,
      maxCents: f.maxCents!,
      isPopular: f.isPopular,
      allowAutoReinvest: f.allowAutoReinvest,
    };
    try {
      if (planId) {
        const res = await update({ planId, ...payload });
        if (status && status !== "retired") {
          const want = f.active ? "active" : "hidden";
          if (want !== status) await setStatus({ planId: res.planId, status: want });
        }
        toast.success(res.newVersion ? `Saved as version ${res.version}` : "Plan updated");
        if (res.planId !== planId) router.replace(`/admin/plans/${res.planId}`);
      } else {
        const id = await create({ ...payload, status: f.active ? "active" : "hidden" });
        toast.success(`${f.name} created`);
        router.replace(`/admin/plans/${id}`);
      }
    } catch (err) {
      setError(errorInfo(err).message);
    } finally {
      setBusy(false);
    }
  }

  const fld = "bg-mv-ink-2 py-3 text-sm";
  const retired = status === "retired";
  return (
    <div className="flex flex-col items-start gap-5 xl:flex-row">
      <Card className="w-full min-w-0 p-5 sm:p-6 xl:flex-[2_1_560px]">
        <form onSubmit={onSubmit} noValidate aria-label="Plan editor">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle className="text-[17px]">{planId ? "Edit plan" : "New plan"}</CardTitle>
            {version ? <span className="text-xs text-mv-dim">Version {version} · changes apply to new investments only</span> : null}
          </div>
          {retired ? <p className="mt-3 rounded-xl bg-white/4 px-4 py-3 text-sm text-mv-muted">This plan is retired. Active investments continue to maturity; it can&apos;t be edited.</p> : null}
          <fieldset disabled={retired} className="mt-[18px] grid grid-cols-1 gap-3.5 sm:grid-cols-2 2xl:grid-cols-3">
            <div>
              <FieldLabel htmlFor="pl-service">Service</FieldLabel>
              <SelectInput id="pl-service" value={f.service} onChange={(e) => set("service", e.target.value as Service)} className={fld}>
                {SERVICES.map((s) => (
                  <option key={s} value={s}>
                    {SERVICE_META[s].label}
                  </option>
                ))}
              </SelectInput>
            </div>
            <div>
              <FieldLabel htmlFor="pl-tier">Tier label</FieldLabel>
              <TextInput id="pl-tier" value={f.tier} onChange={(e) => set("tier", e.target.value)} maxLength={30} placeholder="e.g. Growth" className={fld} />
            </div>
            <div>
              <FieldLabel htmlFor="pl-name">Plan name</FieldLabel>
              <TextInput id="pl-name" value={f.name} onChange={(e) => set("name", e.target.value)} maxLength={60} placeholder="e.g. Crypto Growth" className={fld} />
            </div>
            <div>
              <FieldLabel htmlFor="pl-rate">Fixed rate (%)</FieldLabel>
              <TextInput id="pl-rate" inputMode="decimal" value={f.rate} onChange={(e) => set("rate", e.target.value.replace(/[^\d.]/g, ""))} placeholder="1.4" className={`${fld} font-mono`} />
            </div>
            <div>
              <FieldLabel htmlFor="pl-period">Rate period</FieldLabel>
              <SelectInput id="pl-period" value={f.ratePeriod} onChange={(e) => set("ratePeriod", e.target.value as RatePeriod)} className={fld}>
                <option value="month">Per month</option>
                <option value="week">Per week</option>
                <option value="day">Per day</option>
                <option value="term">Per term</option>
              </SelectInput>
            </div>
            <div className="grid grid-cols-[1fr_1.3fr] gap-2">
              <div>
                <FieldLabel htmlFor="pl-term">Term</FieldLabel>
                <TextInput id="pl-term" inputMode="numeric" value={f.termValue} onChange={(e) => set("termValue", e.target.value.replace(/\D/g, ""))} className={`${fld} font-mono`} />
              </div>
              <div>
                <FieldLabel htmlFor="pl-unit">Unit</FieldLabel>
                <SelectInput id="pl-unit" value={f.termUnit} onChange={(e) => set("termUnit", e.target.value as TermUnit)} className={fld}>
                  <option value="days">Days</option>
                  <option value="weeks">Weeks</option>
                  <option value="months">Months</option>
                </SelectInput>
              </div>
            </div>
            <div>
              <FieldLabel htmlFor="pl-min">Minimum (USD)</FieldLabel>
              <MoneyInput id="pl-min" valueCents={f.minCents} onChangeCents={(c) => set("minCents", c)} className="py-3 text-sm" />
            </div>
            <div>
              <FieldLabel htmlFor="pl-max">Maximum (USD)</FieldLabel>
              <MoneyInput id="pl-max" valueCents={f.maxCents} onChangeCents={(c) => set("maxCents", c)} className="py-3 text-sm" />
            </div>
            <div>
              <FieldLabel htmlFor="pl-pay">Earnings credited</FieldLabel>
              <SelectInput id="pl-pay" value={f.payoutFrequency} onChange={(e) => set("payoutFrequency", e.target.value as PayoutFrequency)} className={fld}>
                {(Object.keys(PAYOUT_LABEL) as PayoutFrequency[]).map((k) => (
                  <option key={k} value={k}>
                    {PAYOUT_LABEL[k]}
                  </option>
                ))}
              </SelectInput>
            </div>
            <div className="sm:col-span-2 2xl:col-span-3">
              <FieldLabel htmlFor="pl-desc">Short description</FieldLabel>
              <textarea id="pl-desc" rows={2} maxLength={400} value={f.description} onChange={(e) => set("description", e.target.value)} className="w-full resize-y rounded-[11px] border border-white/12 bg-mv-ink-2 px-3.5 py-3 text-sm focus:border-mv-crimson focus:outline-none" />
            </div>
            <div className="flex flex-wrap gap-x-5 gap-y-3 text-sm text-mv-text-2 sm:col-span-2 2xl:col-span-3">
              {(
                [
                  ["isPopular", "Show “Popular” badge"],
                  ["allowAutoReinvest", "Allow auto-reinvest"],
                  ["active", "Active (visible to users)"],
                ] as const
              ).map(([k, label]) => (
                <label key={k} className="flex cursor-pointer items-center gap-2">
                  <input type="checkbox" checked={f[k]} onChange={(e) => set(k, e.target.checked)} className="size-[17px] accent-mv-crimson" />
                  {label}
                </label>
              ))}
            </div>
          </fieldset>

          {projection ? (
            <div className="mt-5 rounded-2xl bg-black/25 p-4 text-sm">
              <p className="text-xs uppercase tracking-[0.12em] text-mv-muted">Projection on $1,000</p>
              <p className="mt-2 text-mv-text-2">
                <b className="font-mono text-mv-text">{formatUsd(projection.perPayoutCents)}</b> per payout × {projection.payoutsTotal} ={" "}
                <b className="font-mono text-mv-signal">{formatUsd(projection.totalEarningsCents)}</b> total earnings
                {projection.lastPayoutCents !== projection.perPayoutCents ? ` (last payout ${formatUsd(projection.lastPayoutCents)})` : ""}.
              </p>
            </div>
          ) : null}
          {termsChanged ? (
            <p role="status" className="mt-4 rounded-xl border border-mv-gold/35 bg-mv-gold/8 px-4 py-3 text-sm text-mv-pill-pending">
              Saving creates version {(version ?? 1) + 1}. {activeInvestments ?? 0} active investment{activeInvestments === 1 ? " keeps" : "s keep"} version {version}.
            </p>
          ) : null}
          <FieldError id="pl-error" message={error ?? (problems.length && f.rate ? problems.join(" ") : undefined)} />

          <div className="mt-5 flex flex-wrap justify-end gap-2.5">
            {planId && status && !retired ? (
              <>
                <Button type="button" variant="ghost" onClick={() => setDialog(status === "hidden" ? "active" : "hidden")}>
                  {status === "hidden" ? "Show to users" : "Hide"}
                </Button>
                <Button type="button" variant="danger-outline" onClick={() => setDialog("retired")}>
                  Retire plan
                </Button>
              </>
            ) : null}
            {!retired ? (
              <Button type="submit" loading={busy}>
                {planId ? "Save changes" : "Create plan"}
              </Button>
            ) : null}
          </div>
        </form>
      </Card>

      <aside className="w-full min-w-0 xl:sticky xl:top-6 xl:flex-[1_1_300px]" aria-label="Card preview">
        <p className="mb-2.5 text-xs font-semibold uppercase tracking-[0.14em] text-mv-dim">Live card preview</p>
        <PlanCard
          preview
          plan={{
            service: f.service,
            tier: f.tier,
            name: f.name,
            description: f.description,
            rateBps: terms.rateBps || 0,
            ratePeriod: f.ratePeriod,
            termValue: terms.termValue || 0,
            termUnit: f.termUnit,
            minCents: f.minCents ?? 0,
            maxCents: f.maxCents ?? 0,
            payoutFrequency: f.payoutFrequency,
            isPopular: f.isPopular,
            allowAutoReinvest: f.allowAutoReinvest,
          }}
        />
      </aside>

      <ConfirmDialog
        open={dialog !== null}
        onOpenChange={(o) => !o && setDialog(null)}
        title={dialog === "retired" ? `Retire ${initial.name}?` : dialog === "hidden" ? `Hide ${initial.name}?` : `Show ${initial.name} to users?`}
        confirmLabel={dialog === "retired" ? "Retire plan" : dialog === "hidden" ? "Hide plan" : "Show plan"}
        tone={dialog === "retired" ? "danger" : "primary"}
        loading={busy}
        onConfirm={() => {
          if (!planId || !dialog) return;
          setBusy(true);
          void setStatus({ planId, status: dialog })
            .then(() => {
              toast.success(dialog === "retired" ? "Plan retired" : dialog === "hidden" ? "Plan hidden" : "Plan visible to users");
              setDialog(null);
            }, toastError)
            .finally(() => setBusy(false));
        }}
      >
        <p>
          {dialog === "retired"
            ? "Users can no longer invest in it and it can't be reactivated. Active investments continue to maturity; auto-reinvest falls back to releasing principal."
            : dialog === "hidden"
              ? "It disappears from the plans page. Active investments are unaffected, and you can show it again later."
              : "Users will be able to invest in it immediately."}
        </p>
      </ConfirmDialog>
    </div>
  );
}

export function NewPlanEditor() {
  return (
    <div className="flex flex-col gap-4">
      <Link href="/admin/plans" className="inline-flex items-center gap-1.5 self-start text-sm text-mv-muted hover:text-mv-text">
        <ArrowLeft className="size-4" aria-hidden="true" /> All plans
      </Link>
      <Editor initial={EMPTY} />
    </div>
  );
}

export function EditPlanEditor({ planId }: { planId: Id<"plans"> }) {
  const data = useQuery(api.admin.plans.get, { planId });
  const [history, setHistory] = useState(false);
  if (data === undefined) return <SkeletonBlock className="h-[640px]" />;
  if (data === null) return <Card className="p-8 text-mv-muted">Plan not found.</Card>;
  const p = data.plan;
  const initial: Form = {
    service: p.service,
    tier: p.tier,
    name: p.name,
    description: p.description ?? "",
    rate: String(p.rateBps / 100),
    ratePeriod: p.ratePeriod,
    termValue: String(p.termValue),
    termUnit: p.termUnit,
    minCents: p.minCents,
    maxCents: p.maxCents,
    payoutFrequency: p.payoutFrequency,
    isPopular: p.isPopular,
    allowAutoReinvest: p.allowAutoReinvest,
    active: p.status === "active",
  };
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href="/admin/plans" className="inline-flex items-center gap-1.5 text-sm text-mv-muted hover:text-mv-text">
          <ArrowLeft className="size-4" aria-hidden="true" /> All plans
        </Link>
        <div className="flex items-center gap-2">
          <StatusPill tone={p.status === "active" ? "success" : "neutral"}>{p.status}</StatusPill>
          <Button variant="ghost" size="sm" onClick={() => setHistory(true)}>
            <History aria-hidden="true" /> Version history
          </Button>
        </div>
      </div>
      <Editor key={`${p.id}:${p.status}`} planId={p.id} initial={initial} version={p.version} status={p.status} activeInvestments={p.activeInvestments} />
      <Sheet open={history} onOpenChange={setHistory}>
        <SheetContent side="right" className="w-[min(92vw,420px)] overflow-y-auto border-white/10 bg-mv-ink p-5">
          <SheetTitle className="font-display">Version history</SheetTitle>
          <SheetDescription className="text-sm text-mv-muted">Every change to a term creates a new version. Investments keep the version they were bought on.</SheetDescription>
          <ol className="mt-4 flex flex-col gap-3">
            {data.versions.map((v) => (
              <li key={v.id} className="rounded-xl border border-white/8 p-3.5 text-sm">
                <p className="font-semibold">
                  Version {v.version}
                  {v.version === p.version ? <span className="ml-2 text-xs text-mv-signal">current</span> : null}
                </p>
                <p className="text-xs text-mv-dim">
                  {format(v.createdAt, "d MMM yyyy, HH:mm")} · {v.createdBy}
                </p>
                <ul className="mt-2 flex flex-col gap-1 text-[13px] text-mv-text-2">
                  {v.changes.map((c) => (
                    <li key={c.field}>
                      {c.field === "created" ? "Plan created" : (
                        <>
                          <span className="font-mono text-mv-muted">{c.field}</span>: {c.from} → <b className="text-mv-text">{c.to}</b>
                        </>
                      )}
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ol>
        </SheetContent>
      </Sheet>
    </div>
  );
}
