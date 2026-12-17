"use client";

import { Menu } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Logo } from "@/components/brand/Logo";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

// Nav.dc.html: sticky blurred bar; active link white with crimson underline. Mobile: full-height sheet,
// large links staggered in, CTAs at the bottom (docs/07 §1).
export const NAV_LINKS = [
  { href: "/", label: "Home" },
  { href: "/about", label: "About" },
  { href: "/services", label: "Products & services" },
  { href: "/markets", label: "Markets" },
  { href: "/help", label: "Help" },
  { href: "/legal", label: "Legal" },
] as const;

const isActive = (path: string, href: string) => (href === "/" ? path === "/" : path === href || path.startsWith(`${href}/`));

export function Nav() {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  return (
    <header className="sticky top-0 z-50 border-b border-white/7 bg-mv-ink/74 backdrop-blur-[18px]">
      <div className="mx-auto flex max-w-[1240px] items-center gap-3 px-4 py-3.5 sm:gap-8 sm:px-6">
        <Link href="/" aria-label="Meriverge home" className="shrink-0">
          <Logo size={30} className="sm:hidden" />
          <Logo size={34} className="hidden sm:block" />
        </Link>
        <nav aria-label="Main" className="hidden flex-1 justify-center gap-[26px] text-sm font-medium lg:flex">
          {NAV_LINKS.map((l) => {
            const on = isActive(path, l.href);
            return (
              <Link key={l.href} href={l.href} aria-current={on ? "page" : undefined} className={cn("border-b-2 py-3 transition-colors", on ? "border-mv-crimson text-white" : "border-transparent text-mv-muted hover:text-mv-text")}>
                {l.label}
              </Link>
            );
          })}
        </nav>
        <div className="ml-auto flex items-center gap-2 sm:gap-2.5 lg:ml-0">
          <Link href="/sign-in" className="hidden px-4 py-3 text-sm font-medium text-mv-text-2 hover:text-mv-text sm:inline-block">
            Sign in
          </Link>
          <Link href="/sign-up" className="mv-btn whitespace-nowrap rounded-xl bg-mv-crimson px-3.5 py-3 text-[13px] font-semibold text-white sm:px-5 sm:text-sm">
            Open account
          </Link>
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild>
              <button type="button" aria-label="Open menu" className="grid size-11 place-items-center rounded-xl border border-white/12 lg:hidden">
                <Menu className="size-5" aria-hidden="true" />
              </button>
            </SheetTrigger>
            <SheetContent side="right" className="flex w-full flex-col border-white/8 bg-mv-ink p-6 sm:max-w-md">
              <SheetTitle className="sr-only">Menu</SheetTitle>
              <Logo size={30} />
              <nav aria-label="Main" className="mt-10 flex flex-col gap-1">
                {NAV_LINKS.map((l, i) => (
                  <Link
                    key={l.href}
                    href={l.href}
                    onClick={() => setOpen(false)}
                    aria-current={isActive(path, l.href) ? "page" : undefined}
                    className={cn("mv-hero-in py-3 font-display text-[30px] font-semibold tracking-[-0.03em]", isActive(path, l.href) ? "text-mv-ember" : "text-mv-text")}
                    style={{ animationDelay: `${60 + i * 60}ms` }}
                  >
                    {l.label}
                  </Link>
                ))}
              </nav>
              <div className="mt-auto flex flex-col gap-3 pt-8">
                <Link href="/sign-up" onClick={() => setOpen(false)} className="rounded-2xl bg-mv-crimson py-4 text-center font-semibold text-white">
                  Open account
                </Link>
                <Link href="/sign-in" onClick={() => setOpen(false)} className="rounded-2xl border border-white/18 py-4 text-center font-semibold">
                  Sign in
                </Link>
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </header>
  );
}
