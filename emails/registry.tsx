import type { ReactElement } from "react";
import type { EmailBrand } from "./components/theme";
import AccountWelcome from "./templates/AccountWelcome";
import AuthCode from "./templates/AuthCode";

// Template registry: key → subject + element. Keys follow docs/09-emails.md §3.
// Props arrive untyped from Convex (v.any()), so each entry narrows them defensively.

type Props = Record<string, unknown>;
const str = (p: Props, k: string): string => (typeof p[k] === "string" ? (p[k] as string) : "");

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
} satisfies Record<string, Entry>;

export type TemplateKey = keyof typeof templates;

export function isTemplateKey(key: string): key is TemplateKey {
  return Object.prototype.hasOwnProperty.call(templates, key);
}
