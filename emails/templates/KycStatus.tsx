import { InfoTable, P, PrimaryButton, StatusPill } from "../components/blocks";
import { Layout } from "../components/Layout";
import { previewBrand, type EmailBrand } from "../components/theme";

// kyc.received / kyc.approved / kyc.rejected (docs/09-emails.md §3)
export type KycStatusKind = "received" | "approved" | "rejected";
export type KycStatusProps = { brand: EmailBrand; kind: KycStatusKind; firstName: string; reason?: string };

export const kycSubjects: Record<KycStatusKind, string> = {
  received: "We've received your verification documents",
  approved: "You're verified — your Meriverge dashboard is unlocked",
  rejected: "Action needed: please resubmit your verification documents",
};

export default function KycStatus({ brand, kind, firstName, reason }: KycStatusProps) {
  const hi = <P>Hi {firstName || "there"},</P>;
  if (kind === "received") {
    return (
      <Layout brand={brand} preview="Your documents are under review" eyebrow="Verification" title="Documents received">
        {hi}
        <StatusPill tone="pending">Pending review</StatusPill>
        <P>Thanks — we&apos;ve received your proof of identity and proof of address. Our compliance team reviews every submission by hand, and we&apos;ll email you as soon as it&apos;s done.</P>
        <PrimaryButton href={`${brand.siteUrl}/dashboard/verification`}>View status</PrimaryButton>
      </Layout>
    );
  }
  if (kind === "approved") {
    return (
      <Layout brand={brand} preview="Your identity is verified" eyebrow="Verification" title="You're verified">
        {hi}
        <StatusPill tone="success">Approved</StatusPill>
        <P>Your identity has been verified and your full dashboard is now unlocked. You can deposit funds and start investing whenever you&apos;re ready.</P>
        <PrimaryButton href={`${brand.siteUrl}/dashboard/deposit`}>Make your first deposit</PrimaryButton>
      </Layout>
    );
  }
  return (
    <Layout brand={brand} preview="Your verification needs another look" eyebrow="Verification" title="Please resubmit your documents" securityNote>
      {hi}
      <StatusPill tone="danger">Needs attention</StatusPill>
      <P>We couldn&apos;t approve your verification this time. Here&apos;s what our team said:</P>
      <InfoTable rows={[["Reason", reason || "—"]]} />
      <P>Please upload new documents that address this, and we&apos;ll review them again.</P>
      <PrimaryButton href={`${brand.siteUrl}/dashboard/verification`}>Resubmit documents</PrimaryButton>
    </Layout>
  );
}

KycStatus.PreviewProps = { brand: previewBrand, kind: "rejected", firstName: "Ada", reason: "The back of your ID is blurred." } satisfies KycStatusProps;
