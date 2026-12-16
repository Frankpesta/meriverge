import type { Metadata } from "next";
import { AdminInvestmentDetail } from "@/components/admin/AdminInvestments";
import { PageBody } from "@/components/dashboard/primitives";
import { Topbar } from "@/components/dashboard/Topbar";
import type { Id } from "@/convex/_generated/dataModel";

export const metadata: Metadata = { title: "Investment" };

export default async function InvestmentPage({ params }: PageProps<"/admin/investments/[investmentId]">) {
  const { investmentId } = await params;
  return (
    <>
      <Topbar mode="admin" title="Investment" subtitle="Schedule, ledger and admin actions." />
      <PageBody>
        <AdminInvestmentDetail investmentId={investmentId as Id<"investments">} />
      </PageBody>
    </>
  );
}
