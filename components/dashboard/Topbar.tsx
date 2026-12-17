"use client";

import { Search } from "lucide-react";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { NotificationBell } from "./NotificationBell";
import { UserMenu } from "./UserMenu";

// docs/design/Topbar.dc.html — page title + subtitle, search, bell, avatar menu. On mobile only the title shows;
// the bell lives in the mobile header (AppShell).
export function Topbar({
  title,
  subtitle,
  mode = "user",
  actions,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  mode?: "user" | "admin";
  actions?: ReactNode;
}) {
  const router = useRouter();
  return (
    <header className="flex flex-wrap items-center gap-x-6 gap-y-4 border-b border-white/6 px-4 py-5 sm:px-6 lg:px-8 lg:py-6">
      <div className="min-w-0 flex-[1_1_260px]">
        <h1 className="m-0 font-display text-[22px] font-semibold tracking-[-0.03em] sm:text-[26px]">{title}</h1>
        {subtitle ? <p className="mt-1 text-sm text-mv-muted">{subtitle}</p> : null}
      </div>
      {actions}
      {mode === "user" ? (
        <form
          role="search"
          className="hidden flex-[0_1_280px] items-center gap-2.5 rounded-xl border border-white/8 bg-mv-surface px-3.5 py-[11px] focus-within:border-mv-crimson lg:flex"
          onSubmit={(e) => {
            e.preventDefault();
            const q = String(new FormData(e.currentTarget).get("q") ?? "").trim();
            if (q) router.push(`/dashboard/transactions?q=${encodeURIComponent(q)}`);
          }}
        >
          <Search className="size-[17px] text-mv-dim" aria-hidden="true" />
          <label htmlFor="global-search" className="sr-only">
            Search by reference
          </label>
          <input
            id="global-search"
            name="q"
            type="search"
            placeholder="Search by reference…"
            className="min-w-0 flex-1 border-0 bg-transparent text-sm text-mv-text placeholder:text-mv-dim focus:outline-none"
          />
        </form>
      ) : null}
      <div className="hidden items-center gap-3 lg:flex">
        {mode === "user" ? <NotificationBell /> : null}
        <UserMenu mode={mode} />
      </div>
    </header>
  );
}
