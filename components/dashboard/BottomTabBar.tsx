"use client";

import { useQuery } from "convex/react";
import { Activity, Home, IdCard, Layers, MessageCircle, Plus, UserRound } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { api } from "@/convex/_generated/api";
import { cn } from "@/lib/utils";

// docs/design/MobileDash.dc.html — floating bar, raised crimson Deposit button, safe-area aware. < 1024px only.
export function BottomTabBar() {
  const pathname = usePathname();
  const me = useQuery(api.users.me);
  const verified = me?.kycStatus === "approved";
  const tabs = verified
    ? [
        { label: "Home", href: "/dashboard", icon: Home, exact: true },
        { label: "Plans", href: "/dashboard/plans", icon: Layers },
        { label: "Deposit", href: "/dashboard/deposit", icon: Plus, fab: true },
        { label: "Activity", href: "/dashboard/transactions", icon: Activity },
        { label: "Profile", href: "/dashboard/settings/profile", icon: UserRound, prefix: "/dashboard/settings" },
      ]
    : [
        { label: "Verification", href: "/dashboard/verification", icon: IdCard },
        { label: "Support", href: "/dashboard/support", icon: MessageCircle },
        { label: "Profile", href: "/dashboard/settings/profile", icon: UserRound, prefix: "/dashboard/settings" },
      ];

  return (
    <nav
      aria-label="Primary"
      className="fixed inset-x-3 bottom-[calc(14px+env(safe-area-inset-bottom))] z-40 grid h-[70px] items-center rounded-[22px] border border-white/8 bg-[rgba(18,22,33,0.92)] backdrop-blur-[14px] lg:hidden"
      style={{ gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))` }}
    >
      {tabs.map((t) => {
        const Icon = t.icon;
        const base = "prefix" in t && t.prefix ? t.prefix : t.href;
        const active = "exact" in t && t.exact ? pathname === t.href : pathname === base || pathname.startsWith(`${base}/`);
        const fab = "fab" in t && t.fab;
        return (
          <Link
            key={t.href}
            href={t.href}
            aria-current={active ? "page" : undefined}
            aria-label={fab ? t.label : undefined}
            className={cn(
              "flex min-h-11 flex-col items-center gap-1 text-[10px] font-semibold",
              active || fab ? "text-white" : "text-mv-dim",
            )}
          >
            <span
              className={cn(
                "grid place-items-center rounded-2xl",
                fab ? "-mt-[30px] size-[54px] bg-mv-crimson shadow-[0_10px_30px_-6px_rgba(215,38,61,0.8)]" : "size-7",
              )}
            >
              <Icon className="size-5" strokeWidth={2} aria-hidden="true" />
            </span>
            {fab ? null : t.label}
          </Link>
        );
      })}
    </nav>
  );
}
