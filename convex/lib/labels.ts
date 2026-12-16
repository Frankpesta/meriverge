import type { Doc } from "../_generated/dataModel";

// Display labels (docs/03-data-model.md §2). Shared by server (emails, notifications) and client.
export const ID_DOC_LABEL = {
  national_id: "National ID card (NIN)",
  passport: "International passport",
  drivers_licence: "Driver's licence",
  voters_card: "Voter's card",
} as const;

export const ADDRESS_DOC_LABEL = {
  utility_bill: "Utility bill",
  bank_statement: "Bank statement",
  tenancy_agreement: "Tenancy agreement",
  government_letter: "Government letter",
} as const;

export const SERVICE_LABEL = {
  crypto: "Crypto",
  forex: "Forex",
  metals: "Metals",
  energy: "Energy",
  real_estate: "Real estate",
  ev_charging: "EV charging spots",
  retirement: "Retirement",
} as const;

export function displayName(u: Pick<Doc<"users">, "firstName" | "lastName" | "email">): string {
  const n = `${u.firstName ?? ""} ${u.lastName ?? ""}`.trim();
  return n || u.email || "Unknown";
}

export function initials(u: Pick<Doc<"users">, "firstName" | "lastName" | "email">): string {
  const a = (u.firstName ?? "").trim()[0] ?? "";
  const b = (u.lastName ?? "").trim()[0] ?? "";
  return (a + b || (u.email ?? "?")[0]).toUpperCase();
}
