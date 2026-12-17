import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

// Small shared marketing pieces (eyebrows, section headings, breadcrumbs) per the *.dc.html typography.
export function Eyebrow({ children, tone = "dark", className }: { children: ReactNode; tone?: "dark" | "light"; className?: string }) {
  return <p className={cn("text-[13px] font-semibold uppercase tracking-[0.2em]", tone === "dark" ? "text-mv-ember" : "text-mv-crimson-deep", className)}>{children}</p>;
}

export function H2({ children, className }: { children: ReactNode; className?: string }) {
  return <h2 className={cn("mt-[18px] font-display text-[clamp(34px,4.2vw,58px)] font-bold leading-[1.04] tracking-[-0.035em]", className)}>{children}</h2>;
}

export function Crumbs({ current }: { current: string }) {
  return (
    <nav aria-label="Breadcrumb" className="mv-hero-in text-[13px] text-mv-dim">
      <Link href="/" className="mv-ul">
        Home
      </Link>
      <span aria-hidden="true"> &nbsp;/&nbsp; </span>
      <span className="text-mv-text-2" aria-current="page">
        {current}
      </span>
    </nav>
  );
}

export function Icon({ d, className, stroke = "currentColor", width = 1.8 }: { d: string; className?: string; stroke?: string; width?: number }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke={stroke} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d={d} />
    </svg>
  );
}
