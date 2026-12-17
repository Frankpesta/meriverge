import type { Metadata } from "next";
import { Suspense } from "react";
import { PageBody, SkeletonBlock } from "@/components/dashboard/primitives";
import { Topbar } from "@/components/dashboard/Topbar";
import { TransactionsPage } from "@/components/transactions/TransactionsPage";

export const metadata: Metadata = { title: "Transactions" };

export default function Transactions() {
  return (
    <>
      <Topbar title="Transactions" subtitle="Every movement on your account, newest first." />
      <PageBody>
        <Suspense fallback={<SkeletonBlock className="h-[520px]" />}>
          <TransactionsPage />
        </Suspense>
      </PageBody>
    </>
  );
}
