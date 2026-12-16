import type { Metadata } from "next";
import { KycQueue } from "@/components/admin/KycQueue";
import { PageBody } from "@/components/dashboard/primitives";
import { Topbar } from "@/components/dashboard/Topbar";

export const metadata: Metadata = { title: "KYC reviews" };

export default function AdminKycPage() {
  return (
    <>
      <Topbar mode="admin" title="KYC reviews" subtitle="Approve or reject identity submissions. Approved users get full dashboard access." />
      <PageBody>
        <KycQueue />
      </PageBody>
    </>
  );
}
