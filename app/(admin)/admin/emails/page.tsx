import type { Metadata } from "next";
import { EmailsList } from "@/components/admin/emails/EmailsList";
import { PageBody } from "@/components/dashboard/primitives";
import { Topbar } from "@/components/dashboard/Topbar";

export const metadata: Metadata = { title: "Emails" };

export default function Emails() {
  return (
    <>
      <Topbar mode="admin" title="Emails" subtitle="Message one customer or a whole segment. Every send is audited." />
      <PageBody>
        <EmailsList />
      </PageBody>
    </>
  );
}
