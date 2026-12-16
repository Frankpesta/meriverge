"use client"

import { Toaster as Sonner, type ToasterProps } from "sonner"
import { CircleCheckIcon, InfoIcon, TriangleAlertIcon, OctagonXIcon, Loader2Icon } from "lucide-react"

// Dark theme, crimson accent (docs/08-design-system.md §5). Meriverge has no light mode.
const Toaster = ({ ...props }: ToasterProps) => {
  return (
    <Sonner
      theme="dark"
      position="top-center"
      className="toaster group"
      icons={{
        success: <CircleCheckIcon className="size-4 text-mv-signal" />,
        info: <InfoIcon className="size-4 text-mv-blue" />,
        warning: <TriangleAlertIcon className="size-4 text-mv-gold" />,
        error: <OctagonXIcon className="size-4 text-mv-danger" />,
        loading: <Loader2Icon className="size-4 animate-spin text-mv-ember" />,
      }}
      style={
        {
          "--normal-bg": "#161A25",
          "--normal-text": "var(--mv-text)",
          "--normal-border": "var(--mv-line-strong)",
          "--border-radius": "14px",
        } as React.CSSProperties
      }
      {...props}
    />
  )
}

export { Toaster }
