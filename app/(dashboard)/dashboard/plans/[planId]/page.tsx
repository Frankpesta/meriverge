import type { Metadata } from "next";
import { PageBody } from "@/components/dashboard/primitives";
import { Topbar } from "@/components/dashboard/Topbar";
import { PlanDetail } from "@/components/plans/PlanDetail";

export const metadata: Metadata = { title: "Plan" };

export default async function PlanPage({ params }: PageProps<"/dashboard/plans/[planId]">) {
  const { planId } = await params;
  return (
    <>
      <Topbar title="Plan details" subtitle="Terms, payout schedule and risks before you invest." />
      <PageBody>
        <PlanDetail idOrSlug={decodeURIComponent(planId)} />
      </PageBody>
    </>
  );
}
