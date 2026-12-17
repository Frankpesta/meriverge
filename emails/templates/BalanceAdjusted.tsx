import { InfoTable, P, PrimaryButton, StatusPill } from "../components/blocks";
import { Layout } from "../components/Layout";
import { usdFromCents } from "../components/money";
import { previewBrand, type EmailBrand } from "../components/theme";

// docs/09 §3 balance.adjusted — amount, direction and the user-facing note. Never the internal reason.
export type BalanceAdjustedProps = {
  brand: EmailBrand;
  firstName: string;
  direction: "credit" | "debit";
  bucket: "available" | "earnings";
  amountCents: number;
  note: string;
  reference: string;
  entryId: string;
};

export const balanceAdjustedSubject = (direction: "credit" | "debit") =>
  direction === "credit" ? "Funds were added to your balance" : "Your balance was updated";

export default function BalanceAdjusted({ brand, firstName, direction, bucket, amountCents, note, reference, entryId }: BalanceAdjustedProps) {
  const credit = direction === "credit";
  return (
    <Layout brand={brand} preview={`${credit ? "+" : "−"}${usdFromCents(amountCents)} ${credit ? "added to" : "taken from"} your ${bucket} balance`} eyebrow="Balance" title="Your balance was updated">
      <P>Hi {firstName || "there"},</P>
      <StatusPill tone={credit ? "success" : "info"}>{credit ? "Credit" : "Debit"}</StatusPill>
      <P>
        Our team made an adjustment to your {bucket} balance. {note ? note : "If you have questions about it, reply to this email or open a support ticket."}
      </P>
      <InfoTable
        rows={[
          ["Amount", `${credit ? "+" : "−"}${usdFromCents(amountCents)}`],
          ["Balance", bucket === "available" ? "Available" : "Earnings"],
          ["Reference", reference],
        ]}
      />
      <PrimaryButton href={`${brand.siteUrl}/dashboard/transactions/${entryId}`}>View transaction</PrimaryButton>
    </Layout>
  );
}

BalanceAdjusted.PreviewProps = {
  brand: previewBrand,
  firstName: "Ada",
  direction: "credit",
  bucket: "available",
  amountCents: 2500,
  note: "Goodwill credit for the delayed review.",
  reference: "ADJ-000012",
  entryId: "k123",
} satisfies BalanceAdjustedProps;
