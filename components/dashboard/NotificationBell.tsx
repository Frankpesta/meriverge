"use client";

import { useMutation, useQuery } from "convex/react";
import { formatDistanceToNowStrict } from "date-fns";
import { Bell } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { api } from "@/convex/_generated/api";
import { cn } from "@/lib/utils";

// Bell + popover with the latest 8 (docs/05 §0). Clicking marks read and navigates.
export function NotificationBell({ className }: { className?: string }) {
  const data = useQuery(api.notifications.bell);
  const markRead = useMutation(api.notifications.markRead);
  const markAll = useMutation(api.notifications.markAllRead);
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const unread = data?.unread ?? 0;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"}
          className={cn(
            "relative grid size-11 shrink-0 place-items-center rounded-xl border border-white/8 bg-mv-surface text-mv-text-2 hover:text-mv-text",
            className,
          )}
        >
          <Bell className="size-[19px]" strokeWidth={1.8} aria-hidden="true" />
          {unread > 0 ? (
            <span className="absolute right-[11px] top-[10px] size-2 rounded-full bg-mv-ember shadow-[0_0_0_2px_#0E1118]" aria-hidden="true" />
          ) : null}
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[min(92vw,380px)] rounded-2xl border-white/10 bg-[#161A25] p-0">
        <div className="flex items-center justify-between px-4 py-3">
          <p className="font-display text-sm font-semibold">Notifications</p>
          {unread > 0 ? (
            <button type="button" className="text-xs font-semibold text-mv-rose hover:underline" onClick={() => void markAll({})}>
              Mark all as read
            </button>
          ) : null}
        </div>
        <ul className="max-h-[60vh] overflow-y-auto border-t border-white/6">
          {data === undefined ? (
            <li className="px-4 py-6 text-sm text-mv-muted">Loading…</li>
          ) : data.latest.length === 0 ? (
            <li className="px-4 py-8 text-center text-sm text-mv-muted">You&apos;re all caught up.</li>
          ) : (
            data.latest.map((n) => (
              <li key={n._id}>
                <button
                  type="button"
                  className="flex w-full gap-3 border-b border-white/5 px-4 py-3 text-left hover:bg-white/3"
                  onClick={() => {
                    if (!n.readAt) void markRead({ id: n._id });
                    setOpen(false);
                    if (n.href) router.push(n.href);
                  }}
                >
                  <span className={cn("mt-1.5 size-2 shrink-0 rounded-full", n.readAt ? "bg-transparent" : "bg-mv-ember")} aria-hidden="true" />
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold">{n.title}</span>
                    <span className="mt-0.5 line-clamp-2 block text-[13px] text-mv-muted">{n.body}</span>
                    <span className="mt-1 block text-xs text-mv-dim">{formatDistanceToNowStrict(n.createdAt, { addSuffix: true })}</span>
                  </span>
                </button>
              </li>
            ))
          )}
        </ul>
        <Link
          href="/dashboard/notifications"
          onClick={() => setOpen(false)}
          className="block rounded-b-2xl px-4 py-3 text-center text-sm font-semibold text-mv-rose hover:bg-white/3"
        >
          View all
        </Link>
      </PopoverContent>
    </Popover>
  );
}
