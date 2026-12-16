import type { ReactElement } from "react";
import type { EmailBrand } from "./components/theme";
import AccountWelcome from "./templates/AccountWelcome";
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
  "security.2fa_enabled": security("2fa_enabled"),
  "security.2fa_disabled": security("2fa_disabled"),
  "security.password_changed": security("password_changed"),
} satisfies Record<string, Entry>;

export type TemplateKey = keyof typeof templates;

export function isTemplateKey(key: string): key is TemplateKey {
  return Object.prototype.hasOwnProperty.call(templates, key);
}
