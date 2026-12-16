"use client";

import { Menu } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import { LogoMark } from "@/components/brand/LogoMark";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { Banners } from "./Banners";
import { BottomTabBar } from "./BottomTabBar";
import { NotificationBell } from "./NotificationBell";
import { Sidebar } from "./Sidebar";
import { UserMenu } from "./UserMenu";

// Dashboard/admin chrome (docs/05 §0, docs/06 §0). Desktop ≥ 1024: fixed 264px sidebar. Mobile: header with
// drawer + bell; users also get the bottom tab bar (content padded with pb-28 so nothing hides behind it).
export function AppShell({ mode, children }: { mode: "user" | "admin"; children: ReactNode }) {
  const pathname = usePathname();
  const [drawer, setDrawer] = useState(false);

  // The suspended page is a full-page card with no navigation (docs/05 §19).
  if (pathname === "/dashboard/suspended") return <>{children}</>;

  return (
    <div className="min-h-dvh bg-mv-ink text-mv-text">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[264px] border-r border-white/6 lg:block">
        <Sidebar mode={mode} />
      </aside>

      <header className="sticky top-0 z-30 flex items-center gap-3 border-b border-white/6 bg-mv-ink/90 px-4 py-3 backdrop-blur lg:hidden">
        <button
          type="button"
          aria-label="Open menu"
          onClick={() => setDrawer(true)}
          className="grid size-11 place-items-center rounded-xl border border-white/8 bg-mv-surface text-mv-text-2"
        >
          <Menu className="size-5" aria-hidden="true" />
        </button>
        <Link href={mode === "admin" ? "/admin" : "/dashboard"} className="flex flex-1 items-center gap-2">
          <LogoMark size={28} />
          <span className="font-display text-lg font-bold tracking-[-0.035em]">Meriverge</span>
        </Link>
        {mode === "user" ? <NotificationBell /> : <UserMenu mode="admin" />}
      </header>

      <Sheet open={drawer} onOpenChange={setDrawer}>
        <SheetContent side="left" className="w-[288px] max-w-[85vw] border-white/6 bg-mv-ink-2 p-0">
          <SheetTitle className="sr-only">Navigation</SheetTitle>
          <SheetDescription className="sr-only">Main menu</SheetDescription>
          <Sidebar mode={mode} onNavigate={() => setDrawer(false)} />
        </SheetContent>
      </Sheet>

      <main className={mode === "user" ? "pb-28 lg:pb-0 lg:pl-[264px]" : "lg:pl-[264px]"}>
        {mode === "user" ? <Banners /> : null}
        {children}
      </main>

      {mode === "user" ? <BottomTabBar /> : null}
    </div>
  );
}
