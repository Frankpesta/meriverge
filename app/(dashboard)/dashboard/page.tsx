import { Card, PageBody } from "@/components/dashboard/primitives";
import { Topbar } from "@/components/dashboard/Topbar";
import { VerifiedToast } from "@/components/kyc/KycPage";

// Placeholder — the real home (docs/05 §2, Dash.dc.html) is built in Phase 7.
export default function DashboardHome() {
  return (
    <>
      <VerifiedToast />
      <Topbar title="Dashboard" subtitle="Welcome back" />
      <PageBody>
        <Card className="p-6 text-mv-muted">Your account is verified. Portfolio, charts and activity arrive in a later build phase.</Card>
      </PageBody>
    </>
  );
}
