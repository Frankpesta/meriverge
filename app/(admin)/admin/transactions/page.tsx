import type { Metadata } from "next";
import { AdminLedger } from "@/components/admin/ledger/AdminLedger";
import { PageBody } from "@/components/dashboard/primitives";
import { Topbar } from "@/components/dashboard/Topbar";

export const metadata: Metadata = { title: "Transactions" };

export default function Transactions() {
  return (
    <>
      <Topbar mode="admin" title="Transactions" subtitle="The global ledger: every balance change across all users." />
      <PageBody>
        <AdminLedger />
      </PageBody>
    </>
  );
}
