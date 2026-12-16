import type { Metadata } from "next";
import { DepositDetail } from "@/components/deposits/DepositDetail";
import { PageBody } from "@/components/dashboard/primitives";
import { Topbar } from "@/components/dashboard/Topbar";
import type { Id } from "@/convex/_generated/dataModel";

export const metadata: Metadata = { title: "Deposit" };

export default async function DepositDetailPage({ params }: PageProps<"/dashboard/deposits/[depositId]">) {
  const { depositId } = await params;
  return (
    <>
      <Topbar title="Deposit" subtitle="Status and details of your deposit." />
      <PageBody>
        <DepositDetail depositId={depositId as Id<"deposits">} />
      </PageBody>
    </>
  );
}
