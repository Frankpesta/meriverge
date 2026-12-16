import { InfoTable, P, PrimaryButton } from "../components/blocks";
import { Layout } from "../components/Layout";
import { previewBrand, type EmailBrand } from "../components/theme";

// security.2fa_enabled / security.2fa_disabled / security.password_changed (docs/09-emails.md §3)
export type SecurityEventKind = "2fa_enabled" | "2fa_disabled" | "password_changed";
export type SecurityEventProps = { brand: EmailBrand; kind: SecurityEventKind; firstName: string; when: string };

const COPY: Record<SecurityEventKind, { title: string; preview: string; body: string }> = {
  "2fa_enabled": {
    title: "Two-factor authentication is on",
    preview: "2FA was turned on for your Meriverge account",
    body: "Your account will now ask for a code from your authenticator app when you sign in and when you withdraw.",
  },
  "2fa_disabled": {
    title: "Two-factor authentication is off",
    preview: "2FA was turned off for your Meriverge account",
    body: "Your account no longer asks for an authenticator code. We strongly recommend turning it back on.",
  },
  password_changed: {
    title: "Your password was changed",
    preview: "The password for your Meriverge account was changed",
    body: "The password for your Meriverge account was just changed, and your other devices were signed out.",
  },
};

export function securitySubject(kind: SecurityEventKind): string {
  return COPY[kind].title;
}

export default function SecurityEvent({ brand, kind, firstName, when }: SecurityEventProps) {
  const copy = COPY[kind];
  return (
    <Layout brand={brand} preview={copy.preview} eyebrow="Security" title={copy.title} securityNote>
      <P>Hi {firstName || "there"},</P>
      <P>{copy.body}</P>
      <InfoTable rows={[["When", when]]} />
      <P>If this wasn&apos;t you, contact support immediately so we can secure your account.</P>
      <PrimaryButton href={`${brand.siteUrl}/dashboard/settings/security`}>Review security settings</PrimaryButton>
    </Layout>
  );
}

SecurityEvent.PreviewProps = {
  brand: previewBrand,
  kind: "2fa_enabled",
  firstName: "Ada",
  when: "16 Dec 2026, 21:40 UTC",
} satisfies SecurityEventProps;
