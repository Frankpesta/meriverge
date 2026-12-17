import type { CSSProperties, ElementType, ReactNode } from "react";
import { cn } from "@/lib/utils";

// docs/07 §3 <Reveal>: rise (56px), scale (0.9) or left (−70px) as it enters view. Pure CSS (globals.css .mv-rv*),
// with an IntersectionObserver fallback from <RevealObserver>. Server component — no JS per element.
const VARIANT = { rise: "mv-rv", scale: "mv-rvs", left: "mv-rvl" } as const;

export function Reveal({
  as: Tag = "div",
  variant = "rise",
  className,
  style,
  children,
  ...rest
}: { as?: ElementType; variant?: keyof typeof VARIANT; className?: string; style?: CSSProperties; children?: ReactNode } & Record<string, unknown>) {
  return (
    <Tag className={cn(VARIANT[variant], className)} style={style} {...rest}>
      {children}
    </Tag>
  );
}
