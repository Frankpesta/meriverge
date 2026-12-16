import { cn } from "@/lib/utils";

// docs/08-design-system.md §1 — two round-capped strokes forming an M meeting on the centre axis + the "verge" diamond.
export function LogoMark({
  size = 32,
  tone = "dark",
  className,
  title,
}: {
  size?: number;
  /** dark = for dark backgrounds (white right stroke); light = ink right stroke; mono = currentColor only */
  tone?: "dark" | "light" | "mono";
  className?: string;
  title?: string;
}) {
  const left = tone === "mono" ? "currentColor" : "#D7263D";
  const right = tone === "light" ? "#07080C" : tone === "mono" ? "currentColor" : "#F4F5F7";
  const diamond = tone === "mono" ? "currentColor" : "#FF4D5E";
  return (
    <svg
      viewBox="0 0 40 40"
      width={size}
      height={size}
      className={cn("shrink-0", className)}
      role={title ? "img" : undefined}
      aria-hidden={title ? undefined : true}
      aria-label={title}
    >
      <path d="M8 32V11l12 12.5" fill="none" stroke={left} strokeWidth="5.2" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M20 23.5L32 11v21" fill="none" stroke={right} strokeWidth="5.2" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M20 3.5l3.4 3.4L20 10.3l-3.4-3.4z" fill={diamond} />
    </svg>
  );
}
