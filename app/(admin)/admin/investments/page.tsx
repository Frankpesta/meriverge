import type { Metadata } from "next";
import { AdminInvestmentsPage } from "@/components/admin/AdminInvestments";
import { PageBody } from "@/components/dashboard/primitives";
import { Topbar } from "@/components/dashboard/Topbar";

export const metadata: Metadata = { title: "Investments" };

export default function Investments() {
  return (
    <>
      <Topbar mode="admin" title="Investments" subtitle="Every investment across the platform, with payouts and maturities ahead." />
      <PageBody>
        <AdminInvestmentsPage />
      </PageBody>
    </>
  );
}
