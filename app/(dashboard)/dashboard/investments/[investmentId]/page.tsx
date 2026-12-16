import type { Metadata } from "next";
import { PageBody } from "@/components/dashboard/primitives";
import { Topbar } from "@/components/dashboard/Topbar";
import { InvestmentDetail } from "@/components/investments/InvestmentDetail";
import type { Id } from "@/convex/_generated/dataModel";

export const metadata: Metadata = { title: "Investment" };

export default async function InvestmentPage({ params }: PageProps<"/dashboard/investments/[investmentId]">) {
  const { investmentId } = await params;
  return (
    <>
      <Topbar title="Investment" subtitle="Schedule, earnings and the terms you invested on." />
      <PageBody>
        <InvestmentDetail investmentId={investmentId as Id<"investments">} />
      </PageBody>
    </>
  );
}
