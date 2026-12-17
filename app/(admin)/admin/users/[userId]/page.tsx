import type { Metadata } from "next";
import { UserProfile } from "@/components/admin/users/UserProfile";
import { PageBody } from "@/components/dashboard/primitives";
import { Topbar } from "@/components/dashboard/Topbar";

export const metadata: Metadata = { title: "User" };

export default async function UserPage({ params }: PageProps<"/admin/users/[userId]">) {
  const { userId } = await params;
  return (
    <>
      <Topbar mode="admin" title="User details" subtitle="Profile, balances, history and account actions." />
      <PageBody>
        <UserProfile userId={userId} />
      </PageBody>
    </>
  );
}
