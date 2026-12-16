import type { Metadata } from "next";
import { AdminAccount } from "@/components/admin/AdminAccount";
import { PageBody } from "@/components/dashboard/primitives";
import { Topbar } from "@/components/dashboard/Topbar";

export const metadata: Metadata = { title: "Account" };

export default function AdminAccountPage() {
  return (
    <>
      <Topbar mode="admin" title="Account" subtitle="Your admin profile, password, two-factor authentication and sessions." />
      <PageBody className="max-w-[1000px]">
        <AdminAccount />
      </PageBody>
    </>
  );
}
