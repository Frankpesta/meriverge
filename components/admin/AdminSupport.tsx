"use client";

import { useMutation, usePaginatedQuery, useQuery } from "convex/react";
import { format, formatDistanceToNowStrict } from "date-fns";
import { Inbox, Search } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { KYC_PILL } from "@/components/admin/users/UsersPage";
import { Card, CardTitle, EmptyState, SkeletonBlock, StatusPill } from "@/components/dashboard/primitives";
import { CATEGORY_LABEL, MessageList, ReplyComposer, TicketStatusPill } from "@/components/support/TicketThread";
import { Button } from "@/components/ui/button";
import { api } from "@/convex/_generated/api";
import { errorInfo } from "@/lib/errors";
import { formatUsd } from "@/lib/format";
import { cn } from "@/lib/utils";

// docs/06 §14. Inbox (Open, Answered, Closed, High priority) + thread view with a user context card.
type Filter = "open" | "answered" | "closed" | "high";
const FILTERS: Array<[Filter, string]> = [
  ["open", "Open"],
  ["answered", "Answered"],
  ["closed", "Closed"],
  ["high", "High priority"],
];

export function AdminSupportInbox() {
  const [filter, setFilter] = useState<Filter>("open");
  const [input, setInput] = useState("");
  const [search, setSearch] = useState("");
  const counts = useQuery(api.admin.support.counts, {});
  const { results, status, loadMore } = usePaginatedQuery(api.admin.support.list, { filter, search: search || undefined }, { initialNumItems: 25 });
  return (
    <Card className="py-2">
      <div className="flex flex-wrap items-center gap-2 px-5 pb-2 pt-3.5">
        {FILTERS.map(([k, l]) => (
          <button key={k} type="button" aria-pressed={filter === k} onClick={() => setFilter(k)} className={cn("rounded-[9px] px-[13px] py-2 text-[13px] font-semibold", filter === k ? "bg-mv-crimson text-white" : "bg-white/4 text-mv-text-2 hover:text-mv-text")}>
            {l}
            {counts ? ` · ${counts[k] > 1000 ? "1,000+" : counts[k]}` : ""}
          </button>
        ))}
      </div>
      <form
        role="search"
        className="mx-5 my-2 flex items-center gap-2 rounded-[10px] border border-white/10 px-3 py-[9px] focus-within:border-mv-crimson"
        onSubmit={(e) => {
          e.preventDefault();
          setSearch(input.trim());
        }}
      >
        <Search className="size-4 text-mv-dim" aria-hidden="true" />
        <label htmlFor="ticket-search" className="sr-only">
          Search tickets by number or customer email
        </label>
        <input id="ticket-search" value={input} onChange={(e) => setInput(e.target.value)} placeholder="T-1042 or customer email" className="min-w-0 flex-1 bg-transparent text-sm focus:outline-none" />
      </form>
      {status === "LoadingFirstPage" ? (
        <SkeletonBlock className="mx-5 my-3 h-48" />
      ) : results.length === 0 ? (
        <EmptyState icon={Inbox} title="No tickets here" />
      ) : (
        <ul>
          {results.map((t) => (
            <li key={t.id}>
              <Link href={`/admin/support/${t.id}`} className="flex items-center gap-3 border-t border-white/5 px-5 py-3.5 hover:bg-white/3">
                <span className={cn("size-2 shrink-0 rounded-full", t.unread ? "bg-mv-ember" : "bg-transparent")} aria-label={t.unread ? "Unread" : undefined} />
                <span className="grid size-9 shrink-0 place-items-center rounded-full bg-[#1C2230] text-xs font-bold text-mv-rose" aria-hidden="true">
                  {t.user.initials}
                </span>
                <span className="min-w-0 flex-1">
                  <span className={cn("block truncate text-sm", t.unread ? "font-semibold" : "font-medium")}>{t.subject}</span>
                  <span className="block truncate text-xs text-mv-dim">
                    T-{t.number} · {t.user.name} · {CATEGORY_LABEL[t.category]}
                  </span>
                </span>
                {t.priority === "high" ? <StatusPill tone="danger" className="hidden sm:inline-flex">High</StatusPill> : null}
                <TicketStatusPill status={t.status} className="hidden sm:inline-flex" />
                <span className="w-16 text-right text-xs text-mv-dim">{formatDistanceToNowStrict(t.lastMessageAt)}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {status === "CanLoadMore" ? (
        <div className="px-5 py-3">
          <Button variant="ghost" size="sm" onClick={() => loadMore(25)}>
            Load more
          </Button>
        </div>
      ) : null}
    </Card>
  );
}

const sel = "min-h-10 rounded-[10px] border border-white/12 bg-mv-ink-2 px-3 text-sm";

export function AdminTicket({ ticketId }: { ticketId: string }) {
  const d = useQuery(api.admin.support.get, { ticketId });
  const reply = useMutation(api.admin.support.reply);
  const setStatus = useMutation(api.admin.support.setStatus);
  const setPriority = useMutation(api.admin.support.setPriority);
  const markRead = useMutation(api.admin.support.markRead);
  useEffect(() => {
    if (d?.ticket.unread) void markRead({ ticketId: d.ticket.id });
  }, [d?.ticket.unread, d?.ticket.id, markRead]);

  if (d === undefined) return <SkeletonBlock className="h-[560px]" />;
  if (d === null) return <Card><EmptyState icon={Inbox} title="Ticket not found" /></Card>;
  const t = d.ticket;
  const u = d.user;
  const run = async (p: Promise<unknown>, ok: string) => {
    try {
      await p;
      toast.success(ok);
    } catch (err) {
      toast.error(errorInfo(err).message);
    }
  };

  return (
    <div className="flex flex-col gap-5 xl:flex-row xl:items-start">
      <Card className="flex min-w-0 flex-col xl:flex-[2_1_0]" aria-label="Conversation">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/6 px-5 py-5 sm:px-6">
          <div className="min-w-0">
            <h2 className="font-display text-lg font-semibold">{t.subject}</h2>
            <p className="mt-1 text-[13px] text-mv-dim">
              T-{t.number} · {CATEGORY_LABEL[t.category]} · opened {format(t.createdAt, "d MMM yyyy, HH:mm")}
              {t.relatedRef ? (
                <>
                  {" · "}
                  <Link className="font-mono text-mv-rose hover:underline" href={`/admin/transactions?ref=${t.relatedRef}`}>
                    {t.relatedRef}
                  </Link>
                </>
              ) : null}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <select aria-label="Status" className={sel} value={t.status} onChange={(e) => void run(setStatus({ ticketId: t.id, status: e.target.value as typeof t.status }), "Status updated")}>
              <option value="open">Open</option>
              <option value="answered">Answered</option>
              <option value="closed">Closed</option>
            </select>
            <select aria-label="Priority" className={sel} value={t.priority} onChange={(e) => void run(setPriority({ ticketId: t.id, priority: e.target.value as typeof t.priority }), "Priority updated")}>
              <option value="low">Low priority</option>
              <option value="normal">Normal priority</option>
              <option value="high">High priority</option>
            </select>
          </div>
        </div>
        <div className="min-h-[320px] flex-1 px-5 py-6 sm:px-6">
          <MessageList messages={d.messages} viewer="admin" />
        </div>
        <ReplyComposer label="Reply to customer" placeholder="Write a reply… the customer gets it by email too." onSend={async (body, attachmentIds) => void (await reply({ ticketId: t.id, body, attachmentIds }))} />
      </Card>

      <Card className="min-w-0 p-5 xl:sticky xl:top-6 xl:flex-[1_1_0]" aria-label="Customer">
        <div className="flex items-center gap-3">
          <span className="grid size-11 shrink-0 place-items-center rounded-full bg-[linear-gradient(135deg,#D7263D,#7A1020)] font-display font-semibold" aria-hidden="true">
            {u.initials}
          </span>
          <div className="min-w-0">
            <Link href={`/admin/users/${u.id}`} className="block truncate font-semibold hover:underline">
              {u.name}
            </Link>
            <p className="truncate text-xs text-mv-dim">
              {u.email} · <span className="font-mono">{u.publicRef}</span>
            </p>
          </div>
        </div>
        <div className="mt-3 flex flex-wrap gap-1.5">
          <StatusPill tone={KYC_PILL[u.kycStatus].tone}>KYC: {KYC_PILL[u.kycStatus].label}</StatusPill>
          {u.status === "suspended" ? <StatusPill tone="danger">Suspended</StatusPill> : null}
        </div>
        <div className="mt-4 grid grid-cols-3 gap-2">
          {(
            [
              ["Available", u.availableCents],
              ["Invested", u.investedCents],
              ["Pending out", u.pendingWithdrawalCents],
            ] as const
          ).map(([k, v]) => (
            <div key={k} className="rounded-xl bg-white/3.5 p-2.5">
              <p className="text-[11px] text-mv-muted">{k}</p>
              <p className="mt-1 font-mono text-[13px] tabular">{formatUsd(v)}</p>
            </div>
          ))}
        </div>
        <CardTitle className="mt-5 text-sm">Recent deposits &amp; withdrawals</CardTitle>
        {d.recent.length === 0 ? (
          <p className="mt-2 text-sm text-mv-muted">None yet.</p>
        ) : (
          <ul className="mt-2">
            {d.recent.map((r) => (
              <li key={r.id}>
                <Link href={r.href} className="flex items-center justify-between gap-2 border-t border-white/5 py-2.5 text-sm hover:bg-white/3">
                  <span>
                    <span className="font-mono text-[13px]">{r.ref}</span>
                    <span className="block text-xs capitalize text-mv-dim">
                      {r.kind} · {r.status} · {format(r.at, "d MMM")}
                    </span>
                  </span>
                  <span className="font-mono tabular">{formatUsd(r.amountCents)}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
        <Button asChild variant="secondary" size="sm" className="mt-4">
          <Link href={`/admin/emails/new?userId=${u.id}`}>Send email</Link>
        </Button>
      </Card>
    </div>
  );
}
