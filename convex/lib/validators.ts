import { v, type Infer } from "convex/values";

// Shared enum validators (docs/03-data-model.md). Imported by schema.ts and functions.
// Must not import schema.ts (no-schema-import-cycle).

export const vRole = v.union(v.literal("user"), v.literal("admin"));
export const vUserStatus = v.union(v.literal("active"), v.literal("suspended"));
export const vKycStatus = v.union(
  v.literal("not_submitted"),
  v.literal("pending"),
  v.literal("approved"),
  v.literal("rejected"),
);
export const vService = v.union(
  v.literal("crypto"),
  v.literal("forex"),
  v.literal("metals"),
  v.literal("energy"),
  v.literal("real_estate"),
  v.literal("ev_charging"),
  v.literal("retirement"),
);
export const vRatePeriod = v.union(v.literal("day"), v.literal("week"), v.literal("month"), v.literal("term"));
export const vTermUnit = v.union(v.literal("days"), v.literal("weeks"), v.literal("months"));
export const vPayoutFrequency = v.union(
  v.literal("daily"),
  v.literal("weekly"),
  v.literal("monthly"),
  v.literal("at_maturity"),
);
export const vPlanStatus = v.union(v.literal("active"), v.literal("hidden"), v.literal("retired"));
export const vInvestmentStatus = v.union(
  v.literal("active"),
  v.literal("matured"),
  v.literal("reinvested"),
  v.literal("cancelled"),
);
export const vDepositStatus = v.union(
  v.literal("pending"),
  v.literal("deposited"),
  v.literal("rejected"),
  v.literal("cancelled"),
);
export const vWithdrawalStatus = v.union(
  v.literal("pending"),
  v.literal("completed"),
  v.literal("rejected"),
  v.literal("cancelled"),
);
export const vLedgerType = v.union(
  v.literal("deposit"),
  v.literal("withdrawal_hold"),
  v.literal("withdrawal_release"),
  v.literal("withdrawal_complete"),
  v.literal("investment"),
  v.literal("earning"),
  v.literal("maturity_release"),
  v.literal("reinvest"),
  v.literal("referral_reward"),
  v.literal("admin_credit"),
  v.literal("admin_debit"),
  v.literal("investment_cancel"),
);
// Internationally accepted photo ID (D62). Passport is single-sided; the others need front + back.
export const vIdDocType = v.union(
  v.literal("passport"),
  v.literal("national_id"),
  v.literal("drivers_licence"),
  v.literal("residence_permit"),
);
export const vAddressDocType = v.union(
  v.literal("utility_bill"),
  v.literal("bank_statement"),
  v.literal("tenancy_agreement"),
  v.literal("government_letter"),
);
export const vAdjustmentBucket = v.union(v.literal("available"), v.literal("earnings"));
export const vAuditActorRole = v.union(v.literal("admin"), v.literal("user"), v.literal("system"));
export const vTicketCategory = v.union(
  v.literal("account"),
  v.literal("verification"),
  v.literal("deposits"),
  v.literal("withdrawals"),
  v.literal("plans"),
  v.literal("other"),
);
export const vTicketStatus = v.union(v.literal("open"), v.literal("answered"), v.literal("closed"));
export const vTicketPriority = v.union(v.literal("low"), v.literal("normal"), v.literal("high"));
export const vSegment = v.union(
  v.literal("kyc_approved"),
  v.literal("kyc_pending"),
  v.literal("active_investors"),
  v.literal("no_deposits"),
);
export const vCampaignAudience = v.union(
  v.object({ kind: v.literal("user"), userId: v.id("users") }),
  v.object({ kind: v.literal("all") }),
  v.object({ kind: v.literal("segment"), segment: vSegment }),
);
export const vCampaignStatus = v.union(
  v.literal("draft"),
  v.literal("scheduled"),
  v.literal("sending"),
  v.literal("sent"),
  v.literal("failed"),
  v.literal("cancelled"),
);
export const vEmailDeliveryStatus = v.union(
  v.literal("queued"),
  v.literal("sent"),
  v.literal("failed"),
  v.literal("skipped"),
);

export type Role = Infer<typeof vRole>;
export type KycStatus = Infer<typeof vKycStatus>;
export type Service = Infer<typeof vService>;
export type RatePeriod = Infer<typeof vRatePeriod>;
export type TermUnit = Infer<typeof vTermUnit>;
export type PayoutFrequency = Infer<typeof vPayoutFrequency>;
export type LedgerType = Infer<typeof vLedgerType>;
