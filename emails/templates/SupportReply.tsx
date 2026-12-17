import { P, PrimaryButton } from "../components/blocks";
import { Layout } from "../components/Layout";
import { mail, previewBrand, type EmailBrand } from "../components/theme";
import { Section, Text } from "@react-email/components";

// docs/09 §3 support.reply — ticket subject, excerpt, CTA view ticket.
export type SupportReplyProps = { brand: EmailBrand; firstName: string; subject: string; number: number; ticketId: string; excerpt: string };

export const supportReplySubject = (number: number, subject: string) => `Re: ${subject} [T-${number}]`;

export default function SupportReply({ brand, firstName, subject, number, ticketId, excerpt }: SupportReplyProps) {
  return (
    <Layout brand={brand} preview={excerpt.slice(0, 120)} eyebrow={`Support · T-${number}`} title="We replied to your ticket">
      <P>Hi {firstName || "there"},</P>
      <P>Our support team replied to “{subject}”.</P>
      <Section style={{ borderLeft: `3px solid ${mail.crimson}`, padding: "4px 0 4px 14px", margin: "0 0 20px" }}>
        <Text style={{ margin: 0, color: mail.text, fontSize: 15, lineHeight: "24px", whiteSpace: "pre-wrap" }}>{excerpt}</Text>
      </Section>
      <PrimaryButton href={`${brand.siteUrl}/dashboard/support/${ticketId}`}>View ticket</PrimaryButton>
    </Layout>
  );
}

SupportReply.PreviewProps = {
  brand: previewBrand,
  firstName: "Ada",
  subject: "Deposit still pending",
  number: 1042,
  ticketId: "k1",
  excerpt: "Thanks Ada — we can see the transaction on-chain. It will be approved shortly and you'll get an email.",
} satisfies SupportReplyProps;
