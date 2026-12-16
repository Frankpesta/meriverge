import type { Metadata } from "next";
import { KycDetail } from "@/components/admin/KycDetail";
import { PageBody } from "@/components/dashboard/primitives";
import { Topbar } from "@/components/dashboard/Topbar";
import type { Id } from "@/convex/_generated/dataModel";

export const metadata: Metadata = { title: "KYC review" };

export default async function AdminKycDetailPage({ params }: PageProps<"/admin/kyc/[submissionId]">) {
  const { submissionId } = await params;
  return (
    <>
      <Topbar mode="admin" title="KYC review" subtitle="Check the documents, then approve or reject with a reason." />
      <PageBody>
        <KycDetail submissionId={submissionId as Id<"kycSubmissions">} />
      </PageBody>
    </>
  );
}
