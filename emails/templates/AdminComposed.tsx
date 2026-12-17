import { PrimaryButton } from "../components/blocks";
import { Layout } from "../components/Layout";
import { previewBrand, type EmailBrand } from "../components/theme";
import { applyMerge, tiptapToEmail, type MergeData } from "../lib/tiptapToEmail";

// docs/09 §3–4 admin.direct / admin.campaign: admin-composed content (+ unsubscribe line for broadcasts only).
export type AdminComposedProps = {
  brand: EmailBrand;
  subject: string;
  preheader?: string;
  bodyJson: unknown;
  ctaLabel?: string;
  ctaUrl?: string;
  merge: MergeData;
  unsubscribeUrl?: string;
};

export default function AdminComposed({ brand, subject, preheader, bodyJson, ctaLabel, ctaUrl, merge, unsubscribeUrl }: AdminComposedProps) {
  const title = applyMerge(subject, merge);
  return (
    <Layout brand={brand} preview={applyMerge(preheader || subject, merge)} title={title} unsubscribeUrl={unsubscribeUrl}>
      {tiptapToEmail(bodyJson, merge)}
      {ctaLabel && ctaUrl && /^https:\/\//.test(ctaUrl) ? <PrimaryButton href={ctaUrl}>{applyMerge(ctaLabel, merge)}</PrimaryButton> : null}
    </Layout>
  );
}

AdminComposed.PreviewProps = {
  brand: previewBrand,
  subject: "New plans for {{firstName}}",
  preheader: "A quick update from Meriverge",
  bodyJson: {
    type: "doc",
    content: [
      { type: "paragraph", content: [{ type: "text", text: "Hi {{firstName}}," }] },
      { type: "paragraph", content: [{ type: "text", text: "We've added new " }, { type: "text", text: "energy", marks: [{ type: "bold" }] }, { type: "text", text: " plans." }] },
    ],
  },
  ctaLabel: "See plans",
  ctaUrl: "https://merivergesolutions.com/dashboard/plans",
  merge: { firstName: "Ada", lastName: "Okafor", email: "ada@example.com" },
  unsubscribeUrl: "https://merivergesolutions.com/unsubscribe?u=x&t=y",
} satisfies AdminComposedProps;
