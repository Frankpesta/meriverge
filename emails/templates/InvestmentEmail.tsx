import { InfoTable, P, PrimaryButton, StatusPill } from "../components/blocks";
import { Layout } from "../components/Layout";
import { usdFromCents } from "../components/money";
import { previewBrand, type EmailBrand } from "../components/theme";

// investment.confirmed / investment.earning / investment.matured / investment.cancelled (docs/09-emails.md §3)
export type InvestmentKind = "confirmed" | "earning" | "matured" | "cancelled";
export type InvestmentEmailProps = {
  brand: EmailBrand;
  kind: InvestmentKind;
  firstName: string;
  planName: string;
  reference: string;
  investmentId: string;
  principalCents?: number;
  amountCents?: number;
  earnedCents?: number;
  totalEarningsCents?: number;
  rateLabel?: string;
  termLabel?: string;
  payoutLabel?: string;
  payoutsTotal?: number;
  index?: number;
  maturesOn?: string;
  autoReinvest?: boolean;
  outcome?: "released" | "reinvested";
  newRef?: string;
  reason?: string;
};

export function investmentSubject(p: { kind: InvestmentKind; planName: string; amountCents?: number; outcome?: string }) {
  switch (p.kind) {
    case "confirmed":
      return `Investment confirmed — ${p.planName}`;
    case "earning":
      return `${usdFromCents(p.amountCents ?? 0)} earnings credited — ${p.planName}`;
    case "matured":
      return p.outcome === "reinvested" ? `${p.planName} matured — auto-reinvested` : `${p.planName} matured — principal released`;
    case "cancelled":
      return `${p.planName} was cancelled — principal returned`;
  }
}

export default function InvestmentEmail(p: InvestmentEmailProps) {
  const link = `${p.brand.siteUrl}/dashboard/investments/${p.investmentId}`;
  const hi = <P>Hi {p.firstName || "there"},</P>;
  if (p.kind === "confirmed") {
    return (
      <Layout brand={p.brand} preview={`You invested ${usdFromCents(p.principalCents ?? 0)} in ${p.planName}`} eyebrow="Investment" title="Investment confirmed" securityNote>
        {hi}
        <StatusPill tone="success">Active</StatusPill>
        <P>Your investment is active. Earnings are credited to your balance on schedule, and your principal is returned at maturity.</P>
        <InfoTable
          rows={[
            ["Reference", p.reference],
            ["Plan", p.planName],
            ["Principal", usdFromCents(p.principalCents ?? 0)],
            ["Rate", p.rateLabel ?? "—"],
            ["Term", p.termLabel ?? "—"],
            ["Payouts", `${p.payoutsTotal ?? 0} · ${p.payoutLabel ?? ""}`],
            ["Total earnings at maturity", usdFromCents(p.totalEarningsCents ?? 0)],
            ["Matures on", p.maturesOn ?? "—"],
            ["Auto-reinvest", p.autoReinvest ? "On" : "Off"],
          ]}
        />
        <PrimaryButton href={link}>View investment</PrimaryButton>
      </Layout>
    );
  }
  if (p.kind === "earning") {
    return (
      <Layout brand={p.brand} preview={`${usdFromCents(p.amountCents ?? 0)} credited from ${p.planName}`} eyebrow="Earnings" title="Earnings credited">
        {hi}
        <P>
          A payout from <b>{p.planName}</b> has been added to your balance. You can withdraw it or invest it again.
        </P>
        <InfoTable rows={[["Amount", usdFromCents(p.amountCents ?? 0)], ["Payout", `${p.index ?? 0} of ${p.payoutsTotal ?? 0}`], ["Reference", p.reference]]} />
        <PrimaryButton href={link}>View schedule</PrimaryButton>
      </Layout>
    );
  }
  if (p.kind === "matured") {
    const reinvested = p.outcome === "reinvested";
    return (
      <Layout brand={p.brand} preview={`${p.planName} has matured`} eyebrow="Maturity" title={reinvested ? "Matured and auto-reinvested" : "Your plan has matured"}>
        {hi}
        <StatusPill tone={reinvested ? "info" : "success"}>{reinvested ? "Reinvested" : "Principal released"}</StatusPill>
        <P>
          {reinvested
            ? `${p.planName} reached maturity and your principal was automatically reinvested as ${p.newRef}.`
            : `${p.planName} reached maturity and your principal is back in your available balance.`}
        </P>
        {!reinvested && p.reason ? <P>Auto-reinvest wasn&apos;t possible because {p.reason}.</P> : null}
        <InfoTable rows={[["Principal", usdFromCents(p.principalCents ?? 0)], ["Earnings paid", usdFromCents(p.earnedCents ?? 0)], ["Reference", p.reference], ...(reinvested ? ([["New investment", p.newRef ?? "—"]] as Array<[string, string]>) : [])]} />
        <PrimaryButton href={link}>{reinvested ? "View new investment" : "View investment"}</PrimaryButton>
      </Layout>
    );
  }
  return (
    <Layout brand={p.brand} preview={`${p.planName} was cancelled`} eyebrow="Investment" title="Investment cancelled" securityNote>
      {hi}
      <StatusPill tone="danger">Cancelled</StatusPill>
      <P>Your investment in {p.planName} was cancelled by our team. Your principal is back in your available balance, and earnings already paid stay in your account.</P>
      <InfoTable rows={[["Principal returned", usdFromCents(p.principalCents ?? 0)], ["Earnings paid", usdFromCents(p.earnedCents ?? 0)], ["Reference", p.reference]]} />
      <PrimaryButton href={`${p.brand.siteUrl}/dashboard/support/new?ref=${p.reference}`}>Contact support</PrimaryButton>
    </Layout>
  );
}

InvestmentEmail.PreviewProps = {
  brand: previewBrand,
  kind: "confirmed",
  firstName: "Ada",
  planName: "Crypto Growth",
  reference: "INV-000310",
  investmentId: "x",
  principalCents: 500000,
  totalEarningsCents: 84000,
  rateLabel: "1.4% per month",
  termLabel: "12 months",
  payoutLabel: "Monthly",
  payoutsTotal: 12,
  maturesOn: "17 Dec 2027",
  autoReinvest: true,
} satisfies InvestmentEmailProps;
