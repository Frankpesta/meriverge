"use client";

import Link from "next/link";
import { useRef, type ReactNode } from "react";
import { cn } from "@/lib/utils";

// docs/07 §3 <MagneticButton>: primary CTAs drift ≤ 6px towards the pointer. Off on touch and reduced motion.
export function MagneticButton({ href, children, className }: { href: string; children: ReactNode; className?: string }) {
  const ref = useRef<HTMLAnchorElement>(null);
  function move(e: React.PointerEvent) {
    const el = ref.current;
    if (!el || e.pointerType !== "mouse" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const r = el.getBoundingClientRect();
    const dx = ((e.clientX - r.left) / r.width - 0.5) * 12;
    const dy = ((e.clientY - r.top) / r.height - 0.5) * 12;
    el.style.translate = `${Math.max(-6, Math.min(6, dx))}px ${Math.max(-6, Math.min(6, dy))}px`;
  }
  return (
    <Link ref={ref} href={href} onPointerMove={move} onPointerLeave={() => ref.current?.style.removeProperty("translate")} className={cn("mv-btn transition-[translate]", className)}>
      {children}
    </Link>
  );
}
