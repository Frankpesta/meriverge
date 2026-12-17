import type { Metadata } from "next";
import { AdminSupportInbox } from "@/components/admin/AdminSupport";
import { PageBody } from "@/components/dashboard/primitives";
import { Topbar } from "@/components/dashboard/Topbar";

export const metadata: Metadata = { title: "Support tickets" };

export default function SupportInbox() {
  return (
    <>
      <Topbar mode="admin" title="Support tickets" subtitle="Oldest open tickets first. Replies email the customer." />
      <PageBody>
        <AdminSupportInbox />
      </PageBody>
    </>
  );
}
