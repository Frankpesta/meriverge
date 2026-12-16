import { InfoTable, P, PrimaryButton } from "../components/blocks";
import { Layout } from "../components/Layout";
import { previewBrand, type EmailBrand } from "../components/theme";

// admin.kyc_new / admin.deposit_new / admin.withdrawal_new / admin.ticket_new / admin.contact_new
export type AdminAlertProps = {
  brand: EmailBrand;
  title: string;
  intro: string;
  rows: Array<[string, string]>;
  path: string; // e.g. "/admin/kyc/abc"
  cta: string;
};

export default function AdminAlert({ brand, title, intro, rows, path, cta }: AdminAlertProps) {
  return (
    <Layout brand={brand} preview={title} eyebrow="Admin alert" title={title}>
      <P>{intro}</P>
      {rows.length > 0 ? <InfoTable rows={rows} /> : null}
      <PrimaryButton href={`${brand.siteUrl}${path}`}>{cta}</PrimaryButton>
    </Layout>
  );
}

AdminAlert.PreviewProps = {
  brand: previewBrand,
  title: "New KYC submission",
  intro: "A new identity submission is waiting for review.",
  rows: [["User", "Ada Okafor · MV-100231"], ["Documents", "National ID · Utility bill"]],
  path: "/admin/kyc",
  cta: "Review now",
} satisfies AdminAlertProps;
