import { cn } from "@/lib/utils";
import { PAYOUT_LABEL, PER, rangeText, rateText, SERVICE_META, termText, type PlanView } from "./format";

// docs/design/Plans.dc.html plan card. Also used as the admin "live card preview".
export function PlanCard({
  plan,
  selected = false,
  onInvest,
  ctaLabel,
  preview = false,
}: {
  plan: Omit<PlanView, "id"> & { id?: string };
  selected?: boolean;
  onInvest?: () => void;
  ctaLabel?: string;
  preview?: boolean;
}) {
  const meta = SERVICE_META[plan.service];
  return (
    <article
      className={cn(
        "relative flex flex-col overflow-hidden rounded-[22px] border p-6 transition-[transform,box-shadow,border-color] duration-300 [transition-timing-function:cubic-bezier(.2,.7,.2,1)]",
        selected || preview
          ? "border-mv-crimson/70 bg-[linear-gradient(170deg,#1C1016,#0E1118)] shadow-[0_30px_60px_-28px_rgba(215,38,61,0.55)]"
          : "border-mv-line bg-mv-surface hover:-translate-y-1.5 hover:border-mv-crimson/50 hover:shadow-[0_30px_60px_-28px_rgba(215,38,61,0.55)] motion-reduce:hover:translate-y-0",
      )}
    >
      <span
        className="absolute inset-x-0 top-0 h-[3px]"
        style={{ background: selected || preview ? "linear-gradient(90deg,#D7263D,#FF4D5E)" : meta.color }}
        aria-hidden="true"
      />
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-bold uppercase tracking-[0.16em]" style={{ color: meta.color }}>
          {plan.tier || "Tier"}
        </span>
        {plan.isPopular ? <span className="rounded-full bg-mv-crimson px-[9px] py-1 text-[11px] font-bold text-white">Popular</span> : null}
      </div>
      <h3 className="mt-2 font-display text-[19px] font-semibold">{plan.name || "Plan name"}</h3>
      <p className="mt-[18px] flex items-baseline gap-1.5">
        <span className="font-display text-[44px] font-bold leading-none tracking-[-0.04em]">{rateText(plan.rateBps)}</span>
        <span className="text-sm text-mv-muted">{PER[plan.ratePeriod]}</span>
      </p>
      <dl className="mt-5 grid grid-cols-[auto_1fr] gap-x-3 gap-y-2.5 text-[13px]">
        <dt className="text-mv-dim">Term</dt>
        <dd className="text-right font-semibold">{termText(plan.termValue, plan.termUnit)}</dd>
        <dt className="text-mv-dim">Amount</dt>
        <dd className="text-right font-semibold">{rangeText(plan.minCents, plan.maxCents)}</dd>
        <dt className="text-mv-dim">Payouts</dt>
        <dd className="text-right font-semibold">{PAYOUT_LABEL[plan.payoutFrequency]}</dd>
      </dl>
      {preview ? (
        <div className="mt-[22px] rounded-xl bg-mv-crimson py-[13px] text-center text-sm font-semibold">Invest now</div>
      ) : (
        <button
          type="button"
          onClick={onInvest}
          aria-pressed={selected}
          aria-label={`${selected ? "Selected" : "Invest in"} ${plan.name}`}
          className={cn(
            "mt-[22px] min-h-11 rounded-xl py-[13px] text-sm font-semibold text-white transition-[transform,box-shadow] hover:-translate-y-0.5 motion-reduce:hover:translate-y-0",
            selected ? "bg-mv-crimson" : "border border-white/12 bg-white/5",
          )}
        >
          {ctaLabel ?? (selected ? "Selected" : "Invest now")}
        </button>
      )}
    </article>
  );
}
