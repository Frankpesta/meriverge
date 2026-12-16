import type { Metadata } from "next";
import { DepositFlow } from "@/components/deposits/DepositFlow";
import { PageBody } from "@/components/dashboard/primitives";
import { Topbar } from "@/components/dashboard/Topbar";

export const metadata: Metadata = { title: "Deposit funds" };

export default function DepositPage() {
  return (
    <>
      <Topbar title="Deposit funds" subtitle="Send crypto to a Meriverge wallet, then submit your transaction hash for confirmation." />
      <PageBody>
        <DepositFlow />
      </PageBody>
    </>
  );
}
