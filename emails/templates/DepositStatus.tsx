import { InfoTable, P, PrimaryButton, StatusPill } from "../components/blocks";
import { Layout } from "../components/Layout";
import { maskMiddle, usdFromCents } from "../components/money";
import { previewBrand, type EmailBrand } from "../components/theme";

// deposit.received / deposit.approved / deposit.rejected (docs/09-emails.md §3)
export type DepositKind = "received" | "approved" | "rejected";
export type DepositStatusProps = {
  brand: EmailBrand;
  kind: DepositKind;
  firstName: string;
  reference: string;
  depositId: string;
  coin: string;
  network: string;
  claimedCents: number;
  creditedCents?: number;
  availableCents?: number;
  txHash: string;
  reviewHours?: number;
  reason?: string;
};

export const depositSubjects: Record<DepositKind, (ref: string) => string> = {
  received: (ref) => `Deposit ${ref} received — pending review`,
  approved: (ref) => `Deposit ${ref} approved — funds credited`,
  rejected: (ref) => `Deposit ${ref} could not be approved`,
};

export default function DepositStatus(p: DepositStatusProps) {
  const link = `${p.brand.siteUrl}/dashboard/deposits/${p.depositId}`;
  const base: Array<[string, string]> = [
    ["Reference", p.reference],
    ["Coin & network", `${p.coin} · ${p.network}`],
    ["Transaction hash", maskMiddle(p.txHash, 8)],
  ];
  if (p.kind === "received") {
    return (
      <Layout brand={p.brand} preview={`We received deposit ${p.reference}`} eyebrow="Deposit" title="Deposit received" securityNote>
        <P>Hi {p.firstName || "there"},</P>
        <StatusPill tone="pending">Pending review</StatusPill>
        <P>
          Thanks — we&apos;ve received your deposit details. An admin will confirm the funds arrived in our wallet
          {p.reviewHours ? `, usually within ${p.reviewHours} hours` : ""}, and then credit your balance.
        </P>
        <InfoTable rows={[...base, ["Amount (claimed)", usdFromCents(p.claimedCents)]]} />
        <PrimaryButton href={link}>Track this deposit</PrimaryButton>
      </Layout>
    );
  }
  if (p.kind === "approved") {
    const credited = p.creditedCents ?? 0;
    const differs = credited !== p.claimedCents;
    return (
      <Layout brand={p.brand} preview={`${usdFromCents(credited)} credited to your balance`} eyebrow="Deposit" title="Deposit approved" securityNote>
        <P>Hi {p.firstName || "there"},</P>
        <StatusPill tone="success">Deposited</StatusPill>
        <P>Your deposit has been confirmed and credited to your available balance.</P>
        <InfoTable
          rows={[
            ...base,
            ["Amount credited", usdFromCents(credited)],
            ...(p.availableCents !== undefined ? ([["New available balance", usdFromCents(p.availableCents)]] as Array<[string, string]>) : []),
          ]}
        />
        {differs ? (
          <P>
            Note: the credited amount differs from the {usdFromCents(p.claimedCents)} you entered, because it reflects the value
            that actually arrived. Contact support if you have questions.
          </P>
        ) : null}
        <PrimaryButton href={`${p.brand.siteUrl}/dashboard/plans`}>Choose a plan</PrimaryButton>
      </Layout>
    );
  }
  return (
    <Layout brand={p.brand} preview={`Deposit ${p.reference} wasn't approved`} eyebrow="Deposit" title="Deposit not approved" securityNote>
      <P>Hi {p.firstName || "there"},</P>
      <StatusPill tone="danger">Rejected</StatusPill>
      <P>We couldn&apos;t confirm this deposit. Here&apos;s what our team said:</P>
      <InfoTable rows={[...base, ["Reason", p.reason || "—"]]} />
      <P>If you believe this is a mistake, reply to this email or open a support ticket with the reference above.</P>
      <PrimaryButton href={`${p.brand.siteUrl}/dashboard/support/new?ref=${p.reference}`}>Contact support</PrimaryButton>
    </Layout>
  );
}

DepositStatus.PreviewProps = {
  brand: previewBrand,
  kind: "approved",
  firstName: "Ada",
  reference: "DEP-000123",
  depositId: "x",
  coin: "USDT",
  network: "Tron (TRC20)",
  claimedCents: 250000,
  creditedCents: 249500,
  availableCents: 1249500,
  txHash: "c".repeat(64),
} satisfies DepositStatusProps;
