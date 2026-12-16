import { P, PrimaryButton } from "../components/blocks";
import { Layout } from "../components/Layout";
import { previewBrand, type EmailBrand } from "../components/theme";

export type AccountWelcomeProps = { brand: EmailBrand; firstName: string };

export default function AccountWelcome({ brand, firstName }: AccountWelcomeProps) {
  return (
    <Layout brand={brand} preview="Your email is verified — one step left" eyebrow="Welcome" title={`Welcome, ${firstName || "investor"}`}>
      <P>Your email is verified and your Meriverge account is ready.</P>
      <P>
        One step left: verify your identity. Upload a photo ID and a proof of address — our team reviews submissions
        manually and we&apos;ll email you as soon as you&apos;re approved.
      </P>
      <PrimaryButton href={`${brand.siteUrl}/dashboard/verification`}>Verify my identity</PrimaryButton>
    </Layout>
  );
}

AccountWelcome.PreviewProps = { brand: previewBrand, firstName: "Ada" } satisfies AccountWelcomeProps;
