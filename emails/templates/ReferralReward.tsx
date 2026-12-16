import { InfoTable, P, PrimaryButton, StatusPill } from "../components/blocks";
import { Layout } from "../components/Layout";
import { usdFromCents } from "../components/money";
import { previewBrand, type EmailBrand } from "../components/theme";

export type ReferralRewardProps = { brand: EmailBrand; firstName: string; referredFirstName: string; amountCents: number };

export default function ReferralReward({ brand, firstName, referredFirstName, amountCents }: ReferralRewardProps) {
  return (
    <Layout brand={brand} preview={`You earned ${usdFromCents(amountCents)} from a referral`} eyebrow="Referrals" title="You earned a referral reward">
      <P>Hi {firstName || "there"},</P>
      <StatusPill tone="success">Credited</StatusPill>
      <P>{referredFirstName || "Someone you invited"} just made their first deposit, so your reward has been added to your available balance.</P>
      <InfoTable rows={[["Reward", usdFromCents(amountCents)], ["Referred", referredFirstName || "—"]]} />
      <PrimaryButton href={`${brand.siteUrl}/dashboard/referrals`}>View your referrals</PrimaryButton>
    </Layout>
  );
}

ReferralReward.PreviewProps = { brand: previewBrand, firstName: "Ada", referredFirstName: "Tunde", amountCents: 12500 } satisfies ReferralRewardProps;
