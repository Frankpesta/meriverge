import type { Metadata } from "next";
import { PageBody } from "@/components/dashboard/primitives";
import { Topbar } from "@/components/dashboard/Topbar";
import { InvestmentsPage } from "@/components/investments/InvestmentsPage";

export const metadata: Metadata = { title: "Investments" };

export default function Investments() {
  return (
    <>
      <Topbar title="Investments" subtitle="Your plans, earnings so far and upcoming payouts." />
      <PageBody>
        <InvestmentsPage />
      </PageBody>
    </>
  );
}
