import type { Metadata } from "next";
import { WalletDetail } from "@/components/admin/WalletDetail";
import { PageBody } from "@/components/dashboard/primitives";
import { Topbar } from "@/components/dashboard/Topbar";
import type { Id } from "@/convex/_generated/dataModel";

export const metadata: Metadata = { title: "Wallet" };

export default async function WalletPage({ params }: PageProps<"/admin/wallets/[walletId]">) {
  const { walletId } = await params;
  return (
    <>
      <Topbar mode="admin" title="Wallet" subtitle="Configuration, fees and totals for this deposit wallet." />
      <PageBody>
        <WalletDetail walletId={walletId as Id<"wallets">} />
      </PageBody>
    </>
  );
}
