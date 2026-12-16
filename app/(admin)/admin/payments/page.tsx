import type { Metadata } from "next";
import { PaymentsPage } from "@/components/admin/PaymentsPage";
import { PageBody } from "@/components/dashboard/primitives";
import { Topbar } from "@/components/dashboard/Topbar";

export const metadata: Metadata = { title: "Deposits & withdrawals" };

export default function AdminPayments() {
  return (
    <>
      <Topbar mode="admin" title="Deposits & withdrawals" subtitle="Confirm funds arrived before crediting. Send payouts, then record the transaction hash." />
      <PageBody>
        <PaymentsPage />
      </PageBody>
    </>
  );
}
