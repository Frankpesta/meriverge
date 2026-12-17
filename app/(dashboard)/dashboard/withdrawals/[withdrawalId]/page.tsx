import type { Metadata } from "next";
import { PageBody } from "@/components/dashboard/primitives";
import { Topbar } from "@/components/dashboard/Topbar";
import { WithdrawalDetail } from "@/components/withdrawals/WithdrawalDetail";
import type { Id } from "@/convex/_generated/dataModel";

export const metadata: Metadata = { title: "Withdrawal" };

export default async function WithdrawalPage({ params }: PageProps<"/dashboard/withdrawals/[withdrawalId]">) {
  const { withdrawalId } = await params;
  return (
    <>
      <Topbar title="Withdrawal" subtitle="Status and details of your withdrawal." />
      <PageBody>
        <WithdrawalDetail withdrawalId={withdrawalId as Id<"withdrawals">} />
      </PageBody>
    </>
  );
}
