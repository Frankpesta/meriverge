import type { Metadata } from "next";
import Link from "next/link";
import { EmailDetail } from "@/components/admin/emails/EmailsList";
import { PageBody } from "@/components/dashboard/primitives";
import { Topbar } from "@/components/dashboard/Topbar";

export const metadata: Metadata = { title: "Email" };

export default async function EmailPage({ params }: PageProps<"/admin/emails/[campaignId]">) {
  const { campaignId } = await params;
  return (
    <>
      <Topbar mode="admin" title="Email" subtitle="Delivery status for every recipient." />
      <PageBody>
        <Link href="/admin/emails" className="mb-4 inline-block text-sm font-semibold text-mv-rose hover:underline">
          ← All emails
        </Link>
        <EmailDetail campaignId={campaignId} />
      </PageBody>
    </>
  );
}
