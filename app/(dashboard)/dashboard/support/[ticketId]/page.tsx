import type { Metadata } from "next";
import Link from "next/link";
import { PageBody } from "@/components/dashboard/primitives";
import { Topbar } from "@/components/dashboard/Topbar";
import { Conversation } from "@/components/support/SupportPage";

export const metadata: Metadata = { title: "Ticket" };

export default async function TicketPage({ params }: PageProps<"/dashboard/support/[ticketId]">) {
  const { ticketId } = await params;
  return (
    <>
      <Topbar title="Support ticket" subtitle="Replies arrive here and by email." />
      <PageBody>
        <Link href="/dashboard/support" className="mb-4 inline-block text-sm font-semibold text-mv-rose hover:underline">
          ← All tickets
        </Link>
        <Conversation ticketId={ticketId} standalone />
      </PageBody>
    </>
  );
}
