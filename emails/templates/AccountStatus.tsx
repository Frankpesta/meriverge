import { P, PrimaryButton, StatusPill } from "../components/blocks";
import { Layout } from "../components/Layout";
import { previewBrand, type EmailBrand } from "../components/theme";

// docs/09 §3 account.suspended / account.reactivated — with a support link.
export type AccountStatusKind = "suspended" | "reactivated";
export type AccountStatusProps = { brand: EmailBrand; kind: AccountStatusKind; firstName: string; reason: string };

export const accountStatusSubjects: Record<AccountStatusKind, string> = {
  suspended: "Your Meriverge account is suspended",
  reactivated: "Your Meriverge account is active again",
};

export default function AccountStatus({ brand, kind, firstName, reason }: AccountStatusProps) {
  const suspended = kind === "suspended";
  return (
    <Layout brand={brand} preview={accountStatusSubjects[kind]} eyebrow="Account" title={suspended ? "Your account is suspended" : "Your account is active again"}>
      <P>Hi {firstName || "there"},</P>
      <StatusPill tone={suspended ? "danger" : "success"}>{suspended ? "Suspended" : "Active"}</StatusPill>
      {suspended ? (
        <>
          <P>We&apos;ve suspended your account, so deposits, investments and withdrawals are paused. Your balances are safe and unchanged.</P>
          {reason ? <P>Reason: {reason}</P> : null}
          <P>Please contact our support team so we can help resolve this.</P>
          <PrimaryButton href={`${brand.siteUrl}/dashboard/support`}>Contact support</PrimaryButton>
        </>
      ) : (
        <>
          <P>Your account has been reactivated. You can use deposits, investments and withdrawals as normal.</P>
          <PrimaryButton href={`${brand.siteUrl}/dashboard`}>Go to your dashboard</PrimaryButton>
        </>
      )}
    </Layout>
  );
}

AccountStatus.PreviewProps = { brand: previewBrand, kind: "suspended", firstName: "Ada", reason: "" } satisfies AccountStatusProps;
