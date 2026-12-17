import type { Metadata } from "next";
import { AdminLedgerEntry } from "@/components/admin/ledger/AdminLedger";
import { PageBody } from "@/components/dashboard/primitives";
import { Topbar } from "@/components/dashboard/Topbar";

export const metadata: Metadata = { title: "Ledger entry" };

export default async function EntryPage({ params }: PageProps<"/admin/transactions/[entryId]">) {
  const { entryId } = await params;
  return (
    <>
      <Topbar mode="admin" title="Ledger entry" subtitle="Balances before and after, with its source." />
      <PageBody>
        <AdminLedgerEntry entryId={entryId} />
      </PageBody>
    </>
  );
}
