import type { Metadata } from "next";
import { AdminOverview } from "@/components/admin/AdminOverview";
import { PageBody } from "@/components/dashboard/primitives";
import { Topbar } from "@/components/dashboard/Topbar";

export const metadata: Metadata = { title: "Overview" };

export default function AdminOverviewPage() {
  return (
    <>
      <Topbar mode="admin" title="Overview" subtitle="Platform health and everything waiting on you." />
      <PageBody>
        <AdminOverview />
      </PageBody>
    </>
  );
}
