import type { Metadata } from "next";
import { AdminPlansPage } from "@/components/admin/AdminPlansPage";
import { PageBody } from "@/components/dashboard/primitives";
import { Topbar } from "@/components/dashboard/Topbar";

export const metadata: Metadata = { title: "Plans" };

export default function Plans() {
  return (
    <>
      <Topbar mode="admin" title="Plans" subtitle="Create, edit and retire plans. Existing investments keep the terms they were bought on." />
      <PageBody>
        <AdminPlansPage />
      </PageBody>
    </>
  );
}
