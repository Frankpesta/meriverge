import type { Metadata } from "next";
import { PageBody } from "@/components/dashboard/primitives";
import { Topbar } from "@/components/dashboard/Topbar";
import { TransactionDetail } from "@/components/transactions/TransactionDetail";

export const metadata: Metadata = { title: "Transaction" };

export default async function TransactionPage({ params }: PageProps<"/dashboard/transactions/[entryId]">) {
  const { entryId } = await params;
  return (
    <>
      <Topbar title="Transaction" subtitle="What happened and how it changed your balances." />
      <PageBody>
        <TransactionDetail entryId={entryId} />
      </PageBody>
    </>
  );
}
