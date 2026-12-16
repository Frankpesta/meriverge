import type { Metadata } from "next";
import { NewPlanEditor } from "@/components/admin/PlanEditor";
import { PageBody } from "@/components/dashboard/primitives";
import { Topbar } from "@/components/dashboard/Topbar";

export const metadata: Metadata = { title: "New plan" };

export default function NewPlan() {
  return (
    <>
      <Topbar mode="admin" title="New plan" subtitle="New plans start hidden unless you tick Active." />
      <PageBody>
        <NewPlanEditor />
      </PageBody>
    </>
  );
}
