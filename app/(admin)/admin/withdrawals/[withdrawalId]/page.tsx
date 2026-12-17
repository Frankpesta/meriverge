import type { Metadata } from "next";
import { AdminWithdrawalDetail } from "@/components/admin/AdminWithdrawalDetail";
import { PageBody } from "@/components/dashboard/primitives";
import { Topbar } from "@/components/dashboard/Topbar";
import type { Id } from "@/convex/_generated/dataModel";

export const metadata: Metadata = { title: "Withdrawal review" };

export default async function AdminWithdrawalPage({ params }: PageProps<"/admin/withdrawals/[withdrawalId]">) {
  const { withdrawalId } = await params;
  return (
    <>
      <Topbar mode="admin" title="Withdrawal" subtitle="Send the net amount, then record the payout hash — or reject and refund." />
      <PageBody>
        <AdminWithdrawalDetail withdrawalId={withdrawalId as Id<"withdrawals">} />
      </PageBody>
    </>
  );
}
