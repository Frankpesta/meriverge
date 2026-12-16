import type { Doc } from "../_generated/dataModel";
import type { PlanTerms } from "./schedule";

// Shared helpers for plans/investments.

export function planTerms(p: Pick<Doc<"plans">, "rateBps" | "ratePeriod" | "termValue" | "termUnit" | "payoutFrequency">): PlanTerms {
  return { rateBps: p.rateBps, ratePeriod: p.ratePeriod, termValue: p.termValue, termUnit: p.termUnit, payoutFrequency: p.payoutFrequency };
}

/** Fields whose change creates a new plan version (docs/04 §8). Everything except cosmetic fields. */
export const VERSIONED_FIELDS = [
  "service",
  "tier",
  "name",
  "rateBps",
  "ratePeriod",
  "termValue",
  "termUnit",
  "minCents",
  "maxCents",
  "payoutFrequency",
  "allowAutoReinvest",
] as const;

/** Cosmetic fields that may be patched in place on the latest version. */
export const COSMETIC_FIELDS = ["description", "isPopular", "sortOrder"] as const;

export function slugify(name: string): string {
  return name
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^\w\s-]/g, "")
    .trim()
    .replace(/[\s_-]+/g, "-")
    .slice(0, 60) || "plan";
}
