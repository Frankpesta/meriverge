import type { Metadata } from "next";
import { Suspense } from "react";
import { EmailComposerPage } from "@/components/admin/emails/EmailComposer";
import { PageBody, SkeletonBlock } from "@/components/dashboard/primitives";
import { Topbar } from "@/components/dashboard/Topbar";

export const metadata: Metadata = { title: "New email" };

export default function NewEmail() {
  return (
    <>
      <Topbar mode="admin" title="New email" subtitle="Audience, content and a live preview of exactly what recipients get." />
      <PageBody>
        <Suspense fallback={<SkeletonBlock className="h-[720px]" />}>
          <EmailComposerPage />
        </Suspense>
      </PageBody>
    </>
  );
}
