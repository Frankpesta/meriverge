import type { ReactElement } from "react";
import type { EmailBrand } from "./components/theme";
import AccountWelcome from "./templates/AccountWelcome";
import AdminAlert from "./templates/AdminAlert";
import KycStatus, { kycSubjects, type KycStatusKind } from "./templates/KycStatus";
import AuthCode from "./templates/AuthCode";
import SecurityEvent, { securitySubject, type SecurityEventKind } from "./templates/SecurityEvent";

// Template registry: key → subject + element. Keys follow docs/09-emails.md §3.
// Props arrive untyped from Convex (v.any()), so each entry narrows them defensively.

type Props = Record<string, unknown>;
const str = (p: Props, k: string): string => (typeof p[k] === "string" ? (p[k] as string) : "");

/** Props may carry `whenMs`; formatted in UTC so every email shows an unambiguous time. */
const when = (p: Props): string =>
  new Date(typeof p.whenMs === "number" ? p.whenMs : Date.now()).toLocaleString("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "UTC",
  }) + " UTC";

const kyc = (kind: KycStatusKind): Entry => ({
  subject: () => kycSubjects[kind],
  render: (brand, p) => <KycStatus brand={brand} kind={kind} firstName={str(p, "firstName")} reason={str(p, "reason")} />,
});

const rows = (p: Props): Array<[string, string]> =>
  Array.isArray(p.rows)
    ? (p.rows as unknown[]).filter((r): r is [string, string] => Array.isArray(r) && r.length === 2).map(([a, b]) => [String(a), String(b)])
    : [];

/** Admin alerts share one layout; `title`, `intro`, `rows`, `path`, `cta` come from the caller. */
const adminAlert: Entry = {
  subject: (p) => `[Meriverge admin] ${str(p, "title")}`,
  render: (brand, p) => (
    <AdminAlert brand={brand} title={str(p, "title")} intro={str(p, "intro")} rows={rows(p)} path={str(p, "path") || "/admin"} cta={str(p, "cta") || "Open admin"} />
  ),
};

const security = (kind: SecurityEventKind): Entry => ({
  subject: () => securitySubject(kind),
  render: (brand, p) => <SecurityEvent brand={brand} kind={kind} firstName={str(p, "firstName")} when={when(p)} />,
});

type Entry = { subject: (p: Props) => string; render: (brand: EmailBrand, p: Props) => ReactElement };

export const templates = {
  "auth.verify": {
    subject: (p) => `${str(p, "code")} is your Meriverge verification code`,
    render: (brand, p) => <AuthCode brand={brand} code={str(p, "code")} purpose="verify" minutes={15} />,
  },
  "auth.reset": {
    subject: (p) => `${str(p, "code")} is your Meriverge password reset code`,
    render: (brand, p) => <AuthCode brand={brand} code={str(p, "code")} purpose="reset" minutes={15} />,
  },
  "account.welcome": {
    subject: () => "Welcome to Meriverge — verify your identity",
    render: (brand, p) => <AccountWelcome brand={brand} firstName={str(p, "firstName")} />,
  },
  "kyc.received": kyc("received"),
  "kyc.approved": kyc("approved"),
  "kyc.rejected": kyc("rejected"),
  "admin.kyc_new": adminAlert,
  "admin.deposit_new": adminAlert,
  "admin.withdrawal_new": adminAlert,
  "admin.ticket_new": adminAlert,
  "admin.contact_new": adminAlert,
  "security.2fa_enabled": security("2fa_enabled"),
  "security.2fa_disabled": security("2fa_disabled"),
  "security.password_changed": security("password_changed"),
} satisfies Record<string, Entry>;

export type TemplateKey = keyof typeof templates;

export function isTemplateKey(key: string): key is TemplateKey {
  return Object.prototype.hasOwnProperty.call(templates, key);
}
