"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const TABS = [
  { label: "Profile", href: "/dashboard/settings/profile" },
  { label: "Security", href: "/dashboard/settings/security" },
  { label: "Notifications", href: "/dashboard/settings/notifications" },
];

// Tabs as routes (docs/05 §18), styled like the tablist in docs/design/Settings.dc.html.
export function SettingsTabs() {
  const pathname = usePathname();
  return (
    <nav aria-label="Settings sections" className="flex max-w-full gap-1.5 self-start overflow-x-auto rounded-[14px] border border-mv-line bg-mv-surface p-[5px]">
      {TABS.map((t) => {
        const active = pathname === t.href;
        return (
          <Link
            key={t.href}
            href={t.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "whitespace-nowrap rounded-[10px] px-[18px] py-2.5 text-sm font-semibold transition-colors",
              active ? "bg-mv-crimson text-white" : "text-mv-muted hover:text-mv-text",
            )}
          >
            {t.label}
          </Link>
        );
      })}
    </nav>
  );
}
