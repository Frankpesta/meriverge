import Link from "next/link";
import { Card, PageBody } from "@/components/dashboard/primitives";
import { Topbar } from "@/components/dashboard/Topbar";

// Placeholder — the overview (docs/06 §1, AdminOverview.dc.html) is built in Phase 8.
export default function AdminOverview() {
  return (
    <>
      <Topbar mode="admin" title="Overview" subtitle="Queues, platform totals and activity." />
      <PageBody>
        <Card className="p-6 text-mv-muted">
          The overview dashboard arrives in a later phase. Meanwhile, review identity submissions in{" "}
          <Link href="/admin/kyc" className="font-semibold text-mv-rose hover:underline">
            KYC reviews
          </Link>
          .
        </Card>
      </PageBody>
    </>
  );
}
