import { cn } from "@/lib/utils";
import { LogoMark } from "./LogoMark";

// Wordmark: Sora 700, letter-spacing −0.035em (docs/08 §1).
export function Logo({
  variant = "full",
  tone = "dark",
  size = 32,
  className,
}: {
  variant?: "full" | "mark";
  tone?: "dark" | "light" | "mono";
  size?: number;
  className?: string;
}) {
  if (variant === "mark") return <LogoMark size={size} tone={tone} className={className} title="Meriverge" />;
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <LogoMark size={size} tone={tone} />
      <span
        className={cn(
          "font-display font-bold tracking-[-0.035em]",
          tone === "light" ? "text-mv-ink" : tone === "mono" ? "text-current" : "text-mv-text",
        )}
        style={{ fontSize: Math.round(size * 0.62) }}
      >
        Meriverge
      </span>
    </span>
  );
}
