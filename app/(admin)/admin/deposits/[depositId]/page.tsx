import type { Metadata } from "next";
import { AdminDepositDetail } from "@/components/admin/AdminDepositDetail";
import { PageBody } from "@/components/dashboard/primitives";
import { Topbar } from "@/components/dashboard/Topbar";
import type { Id } from "@/convex/_generated/dataModel";

export const metadata: Metadata = { title: "Deposit review" };

export default async function AdminDepositPage({ params }: PageProps<"/admin/deposits/[depositId]">) {
  const { depositId } = await params;
  return (
    <>
      <Topbar mode="admin" title="Deposit" subtitle="Check the hash on the explorer, confirm receipt, then approve or reject." />
      <PageBody>
        <AdminDepositDetail depositId={depositId as Id<"deposits">} />
      </PageBody>
    </>
  );
}
