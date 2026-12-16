import type { Metadata } from "next";
import { PageBody } from "@/components/dashboard/primitives";
import { Topbar } from "@/components/dashboard/Topbar";
import { PlansPage } from "@/components/plans/PlansPage";

export const metadata: Metadata = { title: "Investment plans" };

export default function Plans() {
  return (
    <>
      <Topbar title="Investment plans" subtitle="Fixed-rate plans, grouped by service. Pick one to invest from your available balance." />
      <PageBody>
        <PlansPage />
      </PageBody>
    </>
  );
}
