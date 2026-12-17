import { ArrowDownToLine, ArrowUpFromLine, Clock3, Layers, SlidersHorizontal, TrendingUp, Users, type LucideIcon } from "lucide-react";
import type { PillTone } from "@/components/dashboard/primitives";

// Row styling from Transactions.dc.html: icon + colour per category, status pill tones.
export const CATEGORY_META: Record<string, { icon: LucideIcon; color: string; tint: string }> = {
  deposits: { icon: ArrowDownToLine, color: "#3DDC97", tint: "rgba(61,220,151,.12)" },
  withdrawals: { icon: ArrowUpFromLine, color: "#7AA2FF", tint: "rgba(122,162,255,.12)" },
  investments: { icon: Layers, color: "#FF4D5E", tint: "rgba(255,77,94,.12)" },
  earnings: { icon: TrendingUp, color: "#3DDC97", tint: "rgba(61,220,151,.12)" },
  referrals: { icon: Users, color: "#E8B86B", tint: "rgba(232,184,107,.12)" },
  adjustments: { icon: SlidersHorizontal, color: "#C08BFF", tint: "rgba(192,139,255,.12)" },
  maturity: { icon: Clock3, color: "#C08BFF", tint: "rgba(192,139,255,.12)" },
};

export function statusTone(status: string): PillTone {
  switch (status) {
    case "Pending":
      return "pending";
    case "Deposited":
    case "Completed":
    case "Matured":
      return "success";
    case "Credited":
    case "Returned":
    case "Reinvested":
      return "info";
    case "Rejected":
      return "danger";
    case "Active":
      return "active";
    default:
      return "neutral";
  }
}

export function amountClass(cents: number, status: string): string {
  if (status === "Rejected" || status === "Cancelled") return "text-mv-dim line-through decoration-white/20";
  return cents > 0 ? "text-mv-signal" : "text-mv-text";
}
