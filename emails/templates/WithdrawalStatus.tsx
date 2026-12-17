import { Link, Text } from "@react-email/components";
import { explorerTxUrl } from "../../convex/lib/explorers";
import { InfoTable, P, PrimaryButton, StatusPill } from "../components/blocks";
import { Layout } from "../components/Layout";
import { maskMiddle, usdFromCents } from "../components/money";
import { mail, previewBrand, type EmailBrand } from "../components/theme";

// withdrawal.requested / completed / rejected / cancelled (docs/09-emails.md §3). Address masked in the middle.
export type WithdrawalKind = "requested" | "completed" | "rejected" | "cancelled";
export type WithdrawalStatusProps = {
  brand: EmailBrand;
  kind: WithdrawalKind;
  firstName: string;
  reference: string;
  withdrawalId: string;
  coin: string;
  network: string;
  networkKey?: string;
  amountCents: number;
  feeCents: number;
  netCents: number;
  address: string;
  txHash?: string;
  reason?: string;
};

export const withdrawalSubjects: Record<WithdrawalKind, (ref: string) => string> = {
  requested: (ref) => `Withdrawal ${ref} requested`,
  completed: (ref) => `Withdrawal ${ref} sent`,
  rejected: (ref) => `Withdrawal ${ref} was not sent — funds returned`,
  cancelled: (ref) => `Withdrawal ${ref} cancelled — funds returned`,
};

export default function WithdrawalStatus(p: WithdrawalStatusProps) {
  const link = `${p.brand.siteUrl}/dashboard/withdrawals/${p.withdrawalId}`;
  const rows: Array<[string, string]> = [
    ["Reference", p.reference],
    ["Coin & network", `${p.coin} · ${p.network}`],
    ["Amount", usdFromCents(p.amountCents)],
    ["Fee", usdFromCents(p.feeCents)],
    ["You receive", `${usdFromCents(p.netCents)} in ${p.coin}`],
    ["To address", maskMiddle(p.address, 6)],
  ];
  const hi = <P>Hi {p.firstName || "there"},</P>;
  if (p.kind === "requested") {
    return (
      <Layout brand={p.brand} preview={`We received your withdrawal request ${p.reference}`} eyebrow="Withdrawal" title="Withdrawal requested" securityNote>
        {hi}
        <StatusPill tone="pending">Pending</StatusPill>
        <P>The amount is on hold while our team sends the crypto from the company wallet. You&apos;ll get another email with the transaction hash once it&apos;s sent.</P>
        <InfoTable rows={rows} />
        <P>If you didn&apos;t request this, cancel it from your dashboard and contact support immediately.</P>
        <PrimaryButton href={link}>View withdrawal</PrimaryButton>
      </Layout>
    );
  }
  if (p.kind === "completed") {
    const explorer = p.txHash && p.networkKey ? explorerTxUrl(p.networkKey, p.txHash) : null;
    return (
      <Layout brand={p.brand} preview={`${usdFromCents(p.netCents)} in ${p.coin} is on its way`} eyebrow="Withdrawal" title="Withdrawal sent" securityNote>
        {hi}
        <StatusPill tone="success">Completed</StatusPill>
        <P>We&apos;ve sent your withdrawal. It may take a few minutes to appear in your wallet, depending on the network.</P>
        <InfoTable rows={[...rows, ["Transaction hash", maskMiddle(p.txHash ?? "", 10)]]} />
        {explorer ? (
          <Text style={{ margin: "0 0 14px", fontSize: 14 }}>
            <Link href={explorer} style={{ color: mail.rose }}>
              View the transaction on the block explorer
            </Link>
          </Text>
        ) : null}
        <PrimaryButton href={link}>View withdrawal</PrimaryButton>
      </Layout>
    );
  }
  const rejected = p.kind === "rejected";
  return (
    <Layout brand={p.brand} preview={`Withdrawal ${p.reference} ${rejected ? "wasn't sent" : "was cancelled"}`} eyebrow="Withdrawal" title={rejected ? "Withdrawal not sent" : "Withdrawal cancelled"} securityNote>
      {hi}
      <StatusPill tone={rejected ? "danger" : "info"}>{rejected ? "Rejected" : "Cancelled"}</StatusPill>
      <P>
        {rejected ? "Our team couldn't send this withdrawal." : "You cancelled this withdrawal."} {usdFromCents(p.amountCents)} has been returned to your available balance.
      </P>
      <InfoTable rows={[...rows.slice(0, 3), ...(rejected ? ([["Reason", p.reason || "—"]] as Array<[string, string]>) : [])]} />
      <PrimaryButton href={rejected ? `${p.brand.siteUrl}/dashboard/support/new?ref=${p.reference}` : link}>{rejected ? "Contact support" : "View withdrawal"}</PrimaryButton>
    </Layout>
  );
}

WithdrawalStatus.PreviewProps = {
  brand: previewBrand,
  kind: "completed",
  firstName: "Ada",
  reference: "WDR-000045",
  withdrawalId: "x",
  coin: "USDT",
  network: "Tron (TRC20)",
  networkKey: "trc20",
  amountCents: 100000,
  feeCents: 100,
  netCents: 99900,
  address: "TJRabPrwbZy45sbavfcjinPJC18kjpRTv8",
  txHash: "c".repeat(64),
} satisfies WithdrawalStatusProps;
