import type { Doc } from "../_generated/dataModel";

// Display labels (docs/03-data-model.md §2). Shared by server (emails, notifications) and client.
// Order = dropdown order. Internationally accepted KYC documents (D62).
export const ID_DOC_LABEL = {
  passport: "Passport",
  national_id: "National identity card",
  drivers_licence: "Driver's licence",
  residence_permit: "Residence permit",
} as const;

export const ADDRESS_DOC_LABEL = {
  utility_bill: "Utility bill (last 3 months)",
  bank_statement: "Bank or credit card statement (last 3 months)",
  government_letter: "Government or tax letter (last 12 months)",
  tenancy_agreement: "Lease or tenancy agreement",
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
