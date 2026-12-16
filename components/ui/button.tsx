import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"
import { Slot } from "radix-ui"
import { Loader2 } from "lucide-react"

const buttonVariants = cva(
  "group/button inline-flex shrink-0 items-center justify-center rounded-lg border border-transparent bg-clip-padding text-sm font-medium whitespace-nowrap transition-all outline-none select-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 active:not-aria-[haspopup]:translate-y-px disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    // docs/08-design-system.md §5 — primary (crimson), secondary (outline white 18%), ghost, success, danger-outline.
    variants: {
      variant: {
        default:
          "bg-mv-crimson text-white hover:-translate-y-0.5 hover:shadow-[0_14px_36px_-10px_rgba(255,77,94,0.7)] motion-reduce:hover:translate-y-0",
        secondary: "border-white/18 bg-transparent text-mv-text hover:bg-white/5",
        outline: "border-white/18 bg-transparent text-mv-text hover:bg-white/5",
        ghost: "text-mv-text-2 hover:bg-white/5 hover:text-mv-text",
        success:
          "bg-mv-signal font-bold text-[#04140D] shadow-[0_12px_30px_-10px_rgba(61,220,151,0.6)] hover:-translate-y-0.5 motion-reduce:hover:translate-y-0",
        "danger-outline": "border-mv-danger/50 bg-transparent text-mv-pill-danger hover:bg-mv-danger/10",
        destructive: "border-mv-danger/50 bg-transparent text-mv-pill-danger hover:bg-mv-danger/10",
        link: "text-mv-rose underline-offset-4 hover:underline",
      },
      size: {
        default: "h-11 gap-2 rounded-xl px-5 text-[15px] font-semibold",
        xs: "h-7 gap-1 rounded-lg px-2 text-xs",
        sm: "h-9 gap-1.5 rounded-[10px] px-3.5 text-[13px] font-semibold",
        lg: "h-[52px] gap-2 rounded-[14px] px-7 text-base font-semibold",
        icon: "size-11 rounded-xl",
        "icon-xs": "size-7 rounded-lg",
        "icon-sm": "size-9 rounded-[10px]",
        "icon-lg": "size-12 rounded-xl",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

function Button({
  className,
  variant = "default",
  size = "default",
  asChild = false,
  loading = false,
  children,
  disabled,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean
    loading?: boolean
  }) {
  const Comp = asChild ? Slot.Root : "button"

  return (
    <Comp
      data-slot="button"
      data-variant={variant}
      data-size={size}
      className={cn(buttonVariants({ variant, size, className }))}
      disabled={asChild ? undefined : disabled || loading}
      aria-busy={loading || undefined}
      {...props}
    >
      {asChild ? (
        children
      ) : (
        <>
          {loading ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}
          {children}
        </>
      )}
    </Comp>
  )
}

export { Button, buttonVariants }
