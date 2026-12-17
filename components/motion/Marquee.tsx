import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

// docs/07 §3 <Marquee>: infinite loop of duplicated children (translateX −50%), optional edge fade, pause on hover.
export function Marquee({ children, duration = 48, fade = false, className, label }: { children: ReactNode; duration?: number; fade?: boolean; className?: string; label?: string }) {
  return (
    <div className={cn("overflow-hidden", fade && "mv-fade-x", className)} aria-label={label} role={label ? "region" : undefined}>
      <div className="mv-marq flex w-max" style={{ animationDuration: `${duration}s` }}>
        <div className="flex">{children}</div>
        <div className="flex" aria-hidden="true">
          {children}
        </div>
      </div>
    </div>
  );
}
