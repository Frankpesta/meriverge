import type { Metadata } from "next";
import { UsersPage } from "@/components/admin/users/UsersPage";
import { PageBody } from "@/components/dashboard/primitives";
import { Topbar } from "@/components/dashboard/Topbar";

export const metadata: Metadata = { title: "Users" };

export default function Users() {
  return (
    <>
      <Topbar mode="admin" title="Users" subtitle="Search users, view balances and make adjustments. Every change needs a reason." />
      <PageBody>
        <UsersPage />
      </PageBody>
    </>
  );
}
