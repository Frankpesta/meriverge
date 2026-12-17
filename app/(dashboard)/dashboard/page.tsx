import type { Metadata } from "next";
import { PageBody } from "@/components/dashboard/primitives";
import { Topbar } from "@/components/dashboard/Topbar";
import { DashboardHome } from "@/components/home/DashboardHome";
import { HomeGreeting } from "@/components/home/HomeGreeting";
import { VerifiedToast } from "@/components/kyc/KycPage";

export const metadata: Metadata = { title: "Dashboard" };

export default function DashboardPage() {
  return (
    <>
      <VerifiedToast />
      <Topbar title={<HomeGreeting />} subtitle="Here's how your portfolio is doing today." />
      <PageBody>
        <DashboardHome siteUrl={process.env.NEXT_PUBLIC_SITE_URL ?? "https://merivergesolutions.com"} />
      </PageBody>
    </>
  );
}
