import type { Metadata } from "next";
import { ReferralsPage } from "@/components/deposits/ReferralsPage";
import { PageBody } from "@/components/dashboard/primitives";
import { Topbar } from "@/components/dashboard/Topbar";

export const metadata: Metadata = { title: "Referrals" };

export default function Referrals() {
  return (
    <>
      <Topbar title="Referrals" subtitle="Invite people you trust and earn when they make their first deposit." />
      <PageBody>
        <ReferralsPage siteUrl={process.env.NEXT_PUBLIC_SITE_URL ?? "https://merivergesolutions.com"} />
      </PageBody>
    </>
  );
}
