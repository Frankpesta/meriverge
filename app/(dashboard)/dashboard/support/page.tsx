import type { Metadata } from "next";
import { PageBody } from "@/components/dashboard/primitives";
import { Topbar } from "@/components/dashboard/Topbar";
import { SupportPage } from "@/components/support/SupportPage";

export const metadata: Metadata = { title: "Support" };

export default function Support() {
  return (
    <>
      <Topbar title="Support" subtitle="Open a ticket and a real person replies." />
      <PageBody>
        <SupportPage />
      </PageBody>
    </>
  );
}
