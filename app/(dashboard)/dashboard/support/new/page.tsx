import type { Metadata } from "next";
import { Suspense } from "react";
import { PageBody, SkeletonBlock } from "@/components/dashboard/primitives";
import { Topbar } from "@/components/dashboard/Topbar";
import { NewTicketForm } from "@/components/support/NewTicketForm";

export const metadata: Metadata = { title: "New ticket" };

export default function NewTicket() {
  return (
    <>
      <Topbar title="New ticket" subtitle="Tell us what's going on — include any references you have." />
      <PageBody>
        <Suspense fallback={<SkeletonBlock className="h-[520px] max-w-[720px]" />}>
          <NewTicketForm />
        </Suspense>
      </PageBody>
    </>
  );
}
