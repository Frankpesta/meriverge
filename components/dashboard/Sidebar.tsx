"use client";

import { useAuthActions } from "@convex-dev/auth/react";
import { useQuery } from "convex/react";
import { Lock, LogOut } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { LogoMark } from "@/components/brand/LogoMark";
import { api } from "@/convex/_generated/api";
import { formatUsd } from "@/lib/format";
import { cn } from "@/lib/utils";
import { ADMIN_ACCOUNT_ITEM, ADMIN_NAV, isActive, USER_NAV, VERIFICATION_ITEM, type NavItem } from "./nav";

// docs/design/Sidebar.dc.html — 264px, ink-2 background, crimson gradient + inset bar for the active item.

function NavLink({
  item,
  active,
  locked,
  badge,
  onNavigate,
}: {
  item: NavItem;
  active: boolean;
  locked?: boolean;
  badge?: number;
  onNavigate?: () => void;
}) {
  const Icon = item.icon;
  return (
    <Link
      href={locked ? VERIFICATION_ITEM.href : item.href}
      onClick={onNavigate}
      aria-current={active ? "page" : undefined}
      aria-label={locked ? `${item.label} (locked until verified)` : undefined}
      className={cn(
        "flex min-h-11 items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors",
        active
          ? "bg-[linear-gradient(90deg,rgba(215,38,61,.22),rgba(215,38,61,.06))] text-white shadow-[inset_2px_0_0_#FF4D5E]"
          : "text-mv-text-3 hover:bg-white/4 hover:text-mv-text",
        locked && "opacity-50",
      )}
    >
      <Icon className="size-[19px]" strokeWidth={1.8} aria-hidden="true" />
      <span className="flex-1">{item.label}</span>
      {locked ? <Lock className="size-3.5 text-mv-dim" aria-hidden="true" /> : null}
      {badge ? (
        <span className="min-w-[22px] rounded-full bg-mv-crimson px-[7px] py-0.5 text-center text-[11px] font-bold text-white">
          {badge > 99 ? "99+" : badge}
        </span>
      ) : null}
    </Link>
  );
}

export function Sidebar({ mode, onNavigate }: { mode: "user" | "admin"; onNavigate?: () => void }) {
  const pathname = usePathname();
  const router = useRouter();
  const { signOut } = useAuthActions();
  const me = useQuery(api.users.me);
  const chrome = useQuery(api.shell.userChrome, mode === "user" ? {} : "skip");
  const badges = useQuery(api.shell.adminBadges, mode === "admin" && me?.twoFactorEnabled ? {} : "skip");
  const unverified = mode === "user" && me?.kycStatus !== "approved";

  const name = me ? `${me.firstName} ${me.lastName}`.trim() || me.email : "";
  const initials = me ? ((me.firstName[0] ?? "") + (me.lastName[0] ?? "") || me.email[0] || "?").toUpperCase() : "";

  return (
    <div className="flex h-full flex-col gap-7 bg-mv-ink-2 px-4 py-6">
      <Link href={mode === "admin" ? "/admin" : "/dashboard"} onClick={onNavigate} className="flex items-center gap-2.5 px-2.5">
        <LogoMark size={30} />
        <span className="font-display text-[19px] font-bold tracking-[-0.035em]">Meriverge</span>
        {mode === "admin" ? (
          <span className="rounded-md bg-mv-crimson/18 px-[7px] py-1 text-[10px] font-bold tracking-[0.12em] text-mv-rose">ADMIN</span>
        ) : null}
      </Link>

      <nav aria-label={mode === "admin" ? "Administration" : "Dashboard"} className="mv-no-scrollbar -mx-1 flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-1">
        {mode === "user" ? (
          <div className="flex flex-col gap-1">
            <p className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-mv-dim">Menu</p>
            {(unverified ? [VERIFICATION_ITEM, ...USER_NAV] : USER_NAV).map((item) => (
              <NavLink
                key={item.key}
                item={item}
                active={isActive(item, pathname)}
                locked={unverified && !item.allowUnverified}
                onNavigate={onNavigate}
              />
            ))}
          </div>
        ) : (
          ADMIN_NAV.map((group) => (
            <div key={group.section} className="flex flex-col gap-1">
              <p className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-mv-dim">{group.section}</p>
              {group.items.map((item) => (
                <NavLink
                  key={item.key}
                  item={item}
                  active={isActive(item, pathname)}
                  badge={item.badge && badges ? badges[item.badge] : undefined}
                  onNavigate={onNavigate}
                />
              ))}
            </div>
          ))
        )}
      </nav>

      <div className="flex flex-col gap-3.5">
        {mode === "user" && chrome?.availableCents != null ? (
          <div className="rounded-2xl border border-mv-crimson/30 bg-[linear-gradient(150deg,#2A0A10,#13080B)] p-[18px]">
            <p className="text-xs text-[#D9B8BC]">Available balance</p>
            <p className="mt-1.5 font-display text-[22px] font-semibold tabular">{formatUsd(chrome.availableCents)}</p>
            <Link
              href="/dashboard/deposit"
              onClick={onNavigate}
              className="mt-3.5 block rounded-[10px] bg-mv-crimson px-3 py-2.5 text-center text-[13px] font-semibold text-white hover:bg-mv-crimson/90"
            >
              Deposit funds
            </Link>
          </div>
        ) : null}
        {mode === "admin" ? (
          <NavLink item={ADMIN_ACCOUNT_ITEM} active={isActive(ADMIN_ACCOUNT_ITEM, pathname)} onNavigate={onNavigate} />
        ) : null}
        <div className="flex items-center gap-3 rounded-[14px] bg-white/3 px-3 py-2.5">
          <span className="grid size-[38px] shrink-0 place-items-center rounded-full bg-mv-surface-3 font-display text-sm font-semibold text-mv-rose">
            {initials}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-semibold">{name}</span>
            <span className="block truncate text-xs text-mv-dim">{me?.email}</span>
          </span>
          <button
            type="button"
            aria-label="Sign out"
            onClick={() => void signOut().then(() => router.replace("/sign-in"))}
            className="grid size-9 place-items-center rounded-lg text-mv-dim hover:bg-white/5 hover:text-mv-text"
          >
            <LogOut className="size-[18px]" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}
