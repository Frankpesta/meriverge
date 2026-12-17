import type { Metadata } from "next";
import { AdminSettings } from "@/components/admin/AdminSettings";
import { PageBody } from "@/components/dashboard/primitives";
import { Topbar } from "@/components/dashboard/Topbar";

export const metadata: Metadata = { title: "Settings" };

export default function Settings() {
  return (
    <>
      <Topbar mode="admin" title="Settings" subtitle="Platform-wide options. Each section saves on its own and is audited." />
      <PageBody>
        <AdminSettings />
      </PageBody>
    </>
  );
}
