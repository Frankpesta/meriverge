import type { Metadata } from "next";
import { WalletForm } from "@/components/admin/WalletForm";
import { PageBody } from "@/components/dashboard/primitives";
import { Topbar } from "@/components/dashboard/Topbar";

export const metadata: Metadata = { title: "Add wallet" };

export default function NewWallet() {
  return (
    <>
      <Topbar mode="admin" title="Add a wallet" subtitle="A company wallet users can deposit into." />
      <PageBody className="max-w-[1000px]">
        <WalletForm />
      </PageBody>
    </>
  );
}
