import type { Metadata } from "next";
import { EditPlanEditor } from "@/components/admin/PlanEditor";
import { PageBody } from "@/components/dashboard/primitives";
import { Topbar } from "@/components/dashboard/Topbar";
import type { Id } from "@/convex/_generated/dataModel";

export const metadata: Metadata = { title: "Edit plan" };

export default async function EditPlan({ params }: PageProps<"/admin/plans/[planId]">) {
  const { planId } = await params;
  return (
    <>
      <Topbar mode="admin" title="Edit plan" subtitle="Term changes create a new version; existing investments keep theirs." />
      <PageBody>
        <EditPlanEditor planId={planId as Id<"plans">} />
      </PageBody>
    </>
  );
}
