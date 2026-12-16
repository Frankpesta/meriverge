import { Bitcoin, Building2, Coins, Flame, Landmark, TrendingUp, Zap, type LucideIcon } from "lucide-react";
import { SERVICE_LABEL } from "@/convex/lib/labels";
import type { PayoutFrequency, RatePeriod, Service, TermUnit } from "@/convex/lib/validators";

// Display helpers for plans (docs/03 §2–3 labels and service accent colours).
export const SERVICES: Service[] = ["crypto", "forex", "metals", "energy", "real_estate", "ev_charging", "retirement"];

export const SERVICE_META: Record<Service, { label: string; color: string; text: string; tint: string; icon: LucideIcon }> = {
  crypto: { label: SERVICE_LABEL.crypto, color: "#FF4D5E", text: "text-mv-ember", tint: "bg-mv-ember/14", icon: Bitcoin },
  forex: { label: SERVICE_LABEL.forex, color: "#7AA2FF", text: "text-mv-blue", tint: "bg-mv-blue/14", icon: TrendingUp },
  metals: { label: SERVICE_LABEL.metals, color: "#E8B86B", text: "text-mv-gold", tint: "bg-mv-gold/14", icon: Coins },
  energy: { label: SERVICE_LABEL.energy, color: "#F7A23B", text: "text-mv-amber", tint: "bg-mv-amber/14", icon: Flame },
  real_estate: { label: SERVICE_LABEL.real_estate, color: "#C08BFF", text: "text-mv-violet", tint: "bg-mv-violet/14", icon: Building2 },
  ev_charging: { label: SERVICE_LABEL.ev_charging, color: "#3DDC97", text: "text-mv-signal", tint: "bg-mv-signal/14", icon: Zap },
  retirement: { label: SERVICE_LABEL.retirement, color: "#5CC8D6", text: "text-mv-teal", tint: "bg-mv-teal/14", icon: Landmark },
};

export const rateText = (bps: number) => `${(bps / 100).toLocaleString("en-US", { maximumFractionDigits: 2 })}%`;
export const PER: Record<RatePeriod, string> = { day: "per day", week: "per week", month: "per month", term: "per term" };
export const PAYOUT_LABEL: Record<PayoutFrequency, string> = { daily: "Daily", weekly: "Weekly", monthly: "Monthly", at_maturity: "At maturity" };
export const termText = (value: number, unit: TermUnit) => `${value} ${value === 1 ? unit.replace(/s$/, "") : unit}`;
export const rangeText = (min: number, max: number) =>
  `${(min / 100).toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 })} – ${(max / 100).toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 })}`;

export type PlanView = {
  id: string;
  service: Service;
  tier: string;
  name: string;
  description?: string;
  rateBps: number;
  ratePeriod: RatePeriod;
  termValue: number;
  termUnit: TermUnit;
  minCents: number;
  maxCents: number;
  payoutFrequency: PayoutFrequency;
  isPopular: boolean;
  allowAutoReinvest: boolean;
};
