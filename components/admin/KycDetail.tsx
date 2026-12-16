"use client";

import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { Id } from "@/convex/_generated/dataModel";
import { KycReviewPanel } from "./KycReviewPanel";

export function KycDetail({ submissionId }: { submissionId: Id<"kycSubmissions"> }) {
  const router = useRouter();
  return (
    <div className="flex max-w-5xl flex-col gap-4">
      <Link href="/admin/kyc" className="inline-flex items-center gap-1.5 self-start text-sm text-mv-muted hover:text-mv-text">
        <ArrowLeft className="size-4" aria-hidden="true" /> Back to queue
      </Link>
      <KycReviewPanel
        submissionId={submissionId}
        showHistory
        onDone={(nextId) => router.replace(nextId ? `/admin/kyc/${nextId}` : "/admin/kyc")}
      />
    </div>
  );
}
