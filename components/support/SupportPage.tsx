"use client";

import { useMutation, useQuery } from "convex/react";
import { format } from "date-fns";
import { LifeBuoy, Mail, MessageCircle, Phone, Send as SendIcon } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Card, EmptyState, SkeletonBlock } from "@/components/dashboard/primitives";
import { Button } from "@/components/ui/button";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { errorInfo } from "@/lib/errors";
import { cn } from "@/lib/utils";
import { CATEGORY_LABEL, MessageList, ReplyComposer, TicketStatusPill } from "./TicketThread";

// docs/05 §14 + Support.dc.html. Desktop: list + conversation. Mobile: list; a ticket opens its own route.
export function SupportPage() {
  const tickets = useQuery(api.support.mine);
  const [selected, setSelected] = useState<Id<"tickets"> | null>(null);
  if (tickets === undefined) return <SkeletonBlock className="h-[560px]" />;
  const current = tickets.find((t) => t.id === selected) ?? tickets[0];

  return (
    <div className="flex flex-col items-stretch gap-5 lg:flex-row">
      <Card className="flex min-w-0 flex-col gap-2.5 p-[18px] lg:flex-[1_1_320px]" aria-label="Your tickets">
        <div className="flex items-center justify-between px-1.5 pb-2 pt-1">
          <h2 className="font-display text-[17px] font-semibold">Your tickets</h2>
          <Button asChild size="sm">
            <Link href="/dashboard/support/new">+ New ticket</Link>
          </Button>
        </div>
        {tickets.length === 0 ? (
          <EmptyState icon={LifeBuoy} title="No tickets yet" body="Questions about a deposit, withdrawal or your account? Open a ticket and a real person replies." />
        ) : (
          <ul className="flex flex-col gap-2.5">
            {tickets.map((t) => {
              const on = current?.id === t.id;
              const inner = (
                <>
                  <span className="flex justify-between gap-2.5">
                    <span className="flex items-center gap-2 text-sm font-semibold">
                      {t.unread ? <span className="size-2 rounded-full bg-mv-ember" aria-label="New reply" /> : null}
                      {t.subject}
                    </span>
                    <TicketStatusPill status={t.status} className="h-fit shrink-0 px-2 py-0.5 text-[11px]" />
                  </span>
                  <span className="mt-1.5 block text-xs text-mv-dim">
                    #T-{t.number} · {CATEGORY_LABEL[t.category]} · {format(t.lastMessageAt, "d MMM")}
                  </span>
                </>
              );
              const cls = cn("block w-full rounded-[14px] border px-4 py-3.5 text-left transition-colors hover:bg-white/3", on ? "lg:border-mv-crimson/50 lg:bg-mv-crimson/8" : "border-white/6");
              return (
                <li key={t.id}>
                  {/* Mobile → own route; desktop → right panel. */}
                  <Link href={`/dashboard/support/${t.id}`} className={cn(cls, "lg:hidden")}>
                    {inner}
                  </Link>
                  <button type="button" aria-pressed={on} onClick={() => setSelected(t.id)} className={cn(cls, "hidden lg:block", !on && "border-white/6")}>
                    {inner}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
        <ContactCard />
      </Card>
      {current ? (
        <div className="hidden min-w-0 lg:flex lg:flex-[2_1_520px]">
          <Conversation key={current.id} ticketId={current.id} />
        </div>
      ) : null}
    </div>
  );
}

function ContactCard() {
  const c = useQuery(api.support.contact);
  if (!c) return null;
  const rows = [
    c.email ? { icon: Mail, label: c.email, href: `mailto:${c.email}` } : null,
    c.whatsapp ? { icon: MessageCircle, label: `WhatsApp ${c.whatsapp}`, href: `https://wa.me/${c.whatsapp.replace(/\D/g, "")}` } : null,
    c.telegram ? { icon: SendIcon, label: `Telegram ${c.telegram}`, href: `https://t.me/${c.telegram.replace(/^@/, "")}` } : null,
    c.phone ? { icon: Phone, label: c.phone, href: `tel:${c.phone.replace(/\s/g, "")}` } : null,
  ].filter((r) => r !== null);
  if (rows.length === 0) return null;
  return (
    <div className="mt-auto rounded-[14px] border border-mv-signal/25 bg-mv-signal/6 p-4">
      <p className="text-[13px] font-semibold text-mv-pill-success">Other ways to reach us</p>
      <ul className="mt-2 flex flex-col gap-1.5 text-[13px] text-mv-text-2">
        {rows.map((r) => (
          <li key={r.label}>
            <a href={r.href} className="inline-flex items-center gap-2 hover:underline" target={r.href.startsWith("http") ? "_blank" : undefined} rel="noreferrer">
              <r.icon className="size-3.5" aria-hidden="true" />
              {r.label}
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function Conversation({ ticketId, standalone = false }: { ticketId: string; standalone?: boolean }) {
  const data = useQuery(api.support.get, { ticketId });
  const reply = useMutation(api.support.reply);
  const close = useMutation(api.support.close);
  const markRead = useMutation(api.support.markRead);
  useEffect(() => {
    if (data?.ticket) void markRead({ ticketId: data.ticket.id });
  }, [data?.ticket, data?.messages.length, markRead]);

  if (data === undefined) return <SkeletonBlock className="h-[480px] w-full" />;
  if (data === null) return <Card className="w-full"><EmptyState icon={LifeBuoy} title="Ticket not found" /></Card>;
  const t = data.ticket;
  return (
    <Card className={cn("flex w-full min-w-0 flex-col", standalone && "min-h-[70vh]")} aria-label="Conversation">
      <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-white/6 px-5 py-5 sm:px-6">
        <div className="min-w-0">
          <h2 className="font-display text-lg font-semibold">{t.subject}</h2>
          <p className="mt-1 text-[13px] text-mv-dim">
            #T-{t.number} · {CATEGORY_LABEL[t.category]} · opened {format(t.createdAt, "d MMM")}
            {t.relatedRef ? ` · ${t.relatedRef}` : ""}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <TicketStatusPill status={t.status} />
          {t.status !== "closed" ? (
            <Button
              variant="ghost"
              size="sm"
              onClick={async () => {
                try {
                  await close({ ticketId: t.id });
                  toast.success("Ticket closed");
                } catch (err) {
                  toast.error(errorInfo(err).message);
                }
              }}
            >
              Close ticket
            </Button>
          ) : null}
        </div>
      </div>
      <div className="min-h-[300px] flex-1 px-5 py-6 sm:px-6">
        <MessageList messages={data.messages} viewer="user" />
      </div>
      {t.status === "closed" ? <p className="px-5 text-xs text-mv-dim sm:px-6">This ticket is closed. Reopen it by replying.</p> : null}
      <div className={cn(standalone && "sticky bottom-[calc(env(safe-area-inset-bottom)+64px)] bg-mv-surface lg:static")}>
        <ReplyComposer onSend={async (body, attachmentIds) => void (await reply({ ticketId: t.id, body, attachmentIds }))} />
      </div>
    </Card>
  );
}
