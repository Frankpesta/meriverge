import type { Metadata } from "next";
import Link from "next/link";
import { AdminTicket } from "@/components/admin/AdminSupport";
import { PageBody } from "@/components/dashboard/primitives";
import { Topbar } from "@/components/dashboard/Topbar";

export const metadata: Metadata = { title: "Ticket" };

export default async function TicketPage({ params }: PageProps<"/admin/support/[ticketId]">) {
  const { ticketId } = await params;
  return (
    <>
      <Topbar mode="admin" title="Support ticket" subtitle="Conversation, customer context and status." />
      <PageBody>
        <Link href="/admin/support" className="mb-4 inline-block text-sm font-semibold text-mv-rose hover:underline">
          ← All tickets
        </Link>
        <AdminTicket ticketId={ticketId} />
      </PageBody>
    </>
  );
}
