import Link from "next/link";
import { cn } from "@/lib/utils";

// The Create account / Sign in switch from docs/design/Auth.dc.html. Each tab is its own route.
export function AuthTabs({ active, search }: { active: "sign-up" | "sign-in"; search?: string }) {
  const tabs = [
    { key: "sign-up" as const, label: "Create account", href: `/sign-up${search ?? ""}` },
    { key: "sign-in" as const, label: "Sign in", href: `/sign-in${search ?? ""}` },
  ];
  return (
    <nav aria-label="Account" className="flex rounded-[14px] border border-white/8 bg-mv-surface-1 p-[5px]">
      {tabs.map((t) => (
        <Link
          key={t.key}
          href={t.href}
          aria-current={t.key === active ? "page" : undefined}
          className={cn(
            "flex-1 rounded-[10px] px-3 py-3 text-center text-[15px] font-semibold transition-colors duration-300",
            t.key === active ? "bg-mv-crimson text-white" : "text-mv-muted hover:text-mv-text",
          )}
        >
          {t.label}
        </Link>
      ))}
    </nav>
  );
}

export function AuthHeading({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <div>
      <h1 className="m-0 font-display text-[28px] font-bold tracking-[-0.035em] sm:text-[34px]">{title}</h1>
      {subtitle ? <p className="mt-2 text-mv-muted">{subtitle}</p> : null}
    </div>
  );
}
