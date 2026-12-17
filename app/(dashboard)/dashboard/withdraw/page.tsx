import type { Metadata } from "next";
import { PageBody } from "@/components/dashboard/primitives";
import { Topbar } from "@/components/dashboard/Topbar";
import { WithdrawPage } from "@/components/withdrawals/WithdrawPage";

export const metadata: Metadata = { title: "Withdraw" };

export default function Withdraw() {
  return (
    <>
      <Topbar title="Withdraw" subtitle="Withdraw your available balance and credited earnings to your own wallet." />
      <PageBody>
        <WithdrawPage />
      </PageBody>
    </>
  );
}
