import type { Metadata } from "next";
import { WalletsPage } from "@/components/admin/WalletsPage";
import { PageBody } from "@/components/dashboard/primitives";
import { Topbar } from "@/components/dashboard/Topbar";

export const metadata: Metadata = { title: "Wallets & fees" };

export default function AdminWallets() {
  return (
    <>
      <Topbar mode="admin" title="Wallets & fees" subtitle="Company deposit wallets users pay into, plus withdrawal fees, minimums and the referral rate." />
      <PageBody>
        <WalletsPage />
      </PageBody>
    </>
  );
}
