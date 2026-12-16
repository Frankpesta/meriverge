import { CodeBox, P } from "../components/blocks";
import { Layout } from "../components/Layout";
import { previewBrand, type EmailBrand } from "../components/theme";

// auth.verify + auth.reset (docs/09-emails.md §3). Codes expire in 15 minutes.
export type AuthCodeProps = { brand: EmailBrand; code: string; purpose: "verify" | "reset"; minutes: number };

export default function AuthCode({ brand, code, purpose, minutes }: AuthCodeProps) {
  const verify = purpose === "verify";
  return (
    <Layout
      brand={brand}
      preview={verify ? `Your Meriverge verification code is ${code}` : `Your Meriverge password reset code is ${code}`}
      eyebrow={verify ? "Verify your email" : "Password reset"}
      title={verify ? "Confirm your email address" : "Reset your password"}
      securityNote
    >
      <P>
        {verify
          ? "Enter this code to finish creating your Meriverge account:"
          : "Enter this code to choose a new password for your Meriverge account:"}
      </P>
      <CodeBox code={code} />
      <P>This code expires in {minutes} minutes. If you didn&apos;t ask for it, you can ignore this email.</P>
    </Layout>
  );
}

AuthCode.PreviewProps = { brand: previewBrand, code: "482913", purpose: "verify", minutes: 15 } satisfies AuthCodeProps;
