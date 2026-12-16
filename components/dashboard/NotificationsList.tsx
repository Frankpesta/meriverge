"use client";

import { useMutation, usePaginatedQuery } from "convex/react";
import { formatDistanceToNowStrict, isToday, isThisWeek } from "date-fns";
import { ArrowDownToLine, ArrowUpFromLine, Bell, IdCard, Layers, MessageCircle, ShieldCheck, Users, Wallet, type LucideIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { api } from "@/convex/_generated/api";
import type { Doc } from "@/convex/_generated/dataModel";
import { cn } from "@/lib/utils";
import { Card, EmptyState, SkeletonBlock } from "./primitives";

// docs/05 §17: grouped Today / This week / Earlier; icon by kind; click marks read + navigates; filter; infinite scroll.
const ICONS: Array<[string, LucideIcon]> = [
  ["kyc", IdCard],
  ["deposit", ArrowDownToLine],
  ["withdrawal", ArrowUpFromLine],
  ["investment", Layers],
  ["referral", Users],
  ["balance", Wallet],
  ["support", MessageCircle],
  ["security", ShieldCheck],
];
const iconFor = (kind: string): LucideIcon => ICONS.find(([p]) => kind.startsWith(p))?.[1] ?? Bell;

function group(n: Doc<"notifications">): "Today" | "This week" | "Earlier" {
  if (isToday(n.createdAt)) return "Today";
  if (isThisWeek(n.createdAt, { weekStartsOn: 1 })) return "This week";
  return "Earlier";
}

export function NotificationsList() {
  const [unreadOnly, setUnreadOnly] = useState(false);
  const { results, status, loadMore } = usePaginatedQuery(api.notifications.list, { unreadOnly }, { initialNumItems: 25 });
  const markRead = useMutation(api.notifications.markRead);
  const markAll = useMutation(api.notifications.markAllRead);
  const router = useRouter();

  const groups = new Map<string, Doc<"notifications">[]>();
  for (const n of results) groups.set(group(n), [...(groups.get(group(n)) ?? []), n]);

  return (
    <div className="flex max-w-3xl flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div role="tablist" aria-label="Filter" className="flex gap-1.5 rounded-[14px] border border-mv-line bg-mv-surface p-[5px]">
          {[false, true].map((u) => (
            <button
              key={String(u)}
              type="button"
              role="tab"
              aria-selected={unreadOnly === u}
              onClick={() => setUnreadOnly(u)}
              className={cn("rounded-[10px] px-4 py-2 text-sm font-semibold", unreadOnly === u ? "bg-mv-crimson text-white" : "text-mv-muted")}
            >
              {u ? "Unread" : "All"}
            </button>
          ))}
        </div>
        <Button variant="ghost" size="sm" onClick={() => void markAll({})}>
          Mark all as read
        </Button>
      </div>

      {status === "LoadingFirstPage" ? (
        <SkeletonBlock className="h-64" />
      ) : results.length === 0 ? (
        <Card>
          <EmptyState icon={Bell} title={unreadOnly ? "No unread notifications" : "No notifications yet"} body="Updates about your account, deposits and plans will appear here." />
        </Card>
      ) : (
        [...groups.entries()].map(([label, items]) => (
          <section key={label} aria-labelledby={`grp-${label}`}>
            <h2 id={`grp-${label}`} className="mb-2 px-1 text-xs font-semibold uppercase tracking-[0.14em] text-mv-dim">
              {label}
            </h2>
            <Card className="overflow-hidden">
              <ul>
                {items.map((n, i) => {
                  const Icon = iconFor(n.kind);
                  return (
                    <li key={n._id} className={i ? "border-t border-white/5" : ""}>
                      <button
                        type="button"
                        className="flex w-full items-start gap-3.5 px-4 py-4 text-left hover:bg-white/3 sm:px-5"
                        onClick={() => {
                          if (!n.readAt) void markRead({ id: n._id });
                          if (n.href) router.push(n.href);
                        }}
                      >
                        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-white/5 text-mv-text-2">
                          <Icon className="size-[18px]" aria-hidden="true" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="flex items-center gap-2">
                            <span className="text-sm font-semibold">{n.title}</span>
                            {!n.readAt ? <span className="size-2 rounded-full bg-mv-ember" aria-label="Unread" /> : null}
                          </span>
                          <span className="mt-0.5 block text-[13px] text-mv-muted">{n.body}</span>
                        </span>
                        <span className="shrink-0 text-xs text-mv-dim">{formatDistanceToNowStrict(n.createdAt, { addSuffix: true })}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </Card>
          </section>
        ))
      )}
      {status === "CanLoadMore" ? (
        <Button variant="secondary" className="self-center" onClick={() => loadMore(25)}>
          Load more
        </Button>
      ) : null}
    </div>
  );
}
