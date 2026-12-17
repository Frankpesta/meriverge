import type { LucideIcon } from "lucide-react";
import type { HTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/utils";

// Shared dashboard building blocks (docs/08-design-system.md §5). Cards: radius 20, surface, hairline border.

export function Card({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("rounded-[20px] border border-mv-line bg-mv-surface", className)} {...props} />;
}

export function CardTitle({ children, className }: { children: ReactNode; className?: string }) {
  return <h2 className={cn("font-display text-[17px] font-semibold tracking-[-0.01em] sm:text-lg", className)}>{children}</h2>;
}

const PILL = {
  success: "bg-mv-signal/12 text-mv-pill-success",
  pending: "bg-mv-gold/14 text-mv-pill-pending",
  danger: "bg-mv-danger/14 text-mv-pill-danger",
  info: "bg-mv-blue/14 text-mv-pill-info",
  neutral: "bg-white/6 text-mv-pill-neutral",
  active: "bg-mv-ember/14 text-mv-pill-danger",
} as const;
export type PillTone = keyof typeof PILL;

export function StatusPill({ tone, children, className }: { tone: PillTone; children: ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold transition-colors duration-300",
        PILL[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

export function EmptyState({
  icon: Icon,
  title,
  body,
  action,
  className,
}: {
  icon: LucideIcon;
  title: string;
  body?: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col items-center px-6 py-12 text-center", className)}>
      <span className="grid size-14 place-items-center rounded-2xl bg-mv-crimson/12 text-mv-ember">
        <Icon className="size-6" aria-hidden="true" />
      </span>
      <p className="mt-4 font-display text-base font-semibold">{title}</p>
      {body ? <p className="mt-1.5 max-w-sm text-sm text-mv-muted">{body}</p> : null}
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}

export function ErrorCard({ message, onRetry }: { message?: string; onRetry?: () => void }) {
  return (
    <Card className="border-mv-danger/35 bg-mv-danger/5 p-5 text-sm" role="alert">
      <p className="font-semibold text-mv-text">Something went wrong</p>
      <p className="mt-1 text-mv-text-3">{message ?? "We couldn't load this section."}</p>
      {onRetry ? (
        <button type="button" onClick={onRetry} className="mt-3 font-semibold text-mv-rose hover:underline">
          Try again
        </button>
      ) : null}
    </Card>
  );
}

export function SkeletonBlock({ className }: { className?: string }) {
  return <div className={cn("animate-pulse rounded-xl bg-white/5", className)} aria-hidden="true" />;
}

/** Content wrapper used by every dashboard page: consistent padding + entrance motion. */
export function PageBody({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("mv-in flex flex-col gap-5 px-4 pb-10 pt-5 sm:px-6 lg:px-8 lg:pt-7", className)}>{children}</div>;
}
