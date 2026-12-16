import type { Metadata } from "next";
import { PageBody } from "@/components/dashboard/primitives";
import { Topbar } from "@/components/dashboard/Topbar";
import { KycPage } from "@/components/kyc/KycPage";

export const metadata: Metadata = { title: "Verify your identity" };

export default function VerificationPage() {
  return (
    <>
      <Topbar title="Verify your identity" subtitle="One quick step before your dashboard unlocks." />
      <PageBody>
        <KycPage />
      </PageBody>
    </>
  );
}
