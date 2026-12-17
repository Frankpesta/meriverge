"use client";

import { forwardRef, useState, type InputHTMLAttributes } from "react";
import { parseUsdToCents } from "@/lib/format";
import { cn } from "@/lib/utils";
import { fieldClass } from "./fields";

// USD mask in, integer cents out (docs/08 §5 MoneyInput, CLAUDE.md rule 1).
function display(cents: number | null): string {
  if (cents === null) return "";
  return (cents / 100).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export const MoneyInput = forwardRef<
  HTMLInputElement,
  Omit<InputHTMLAttributes<HTMLInputElement>, "value" | "onChange" | "type"> & {
    valueCents: number | null;
    onChangeCents: (cents: number | null) => void;
    invalid?: boolean;
  }
>(function MoneyInput({ valueCents, onChangeCents, invalid, className, onBlur, ...props }, ref) {
  const [text, setText] = useState(display(valueCents));
  const [focused, setFocused] = useState(false);
  // While not editing, always reflect the canonical cents value (e.g. quick-fill buttons).
  const shown = focused ? text : display(valueCents);
  return (
    <div className="relative">
      <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 font-mono text-lg text-mv-dim" aria-hidden="true">
        $
      </span>
      <input
        ref={ref}
        type="text"
        inputMode="decimal"
        autoComplete="off"
        aria-invalid={invalid || undefined}
        value={shown}
        onFocus={() => {
          // Keep the exact text that's on screen: changing it here would drop the browser's select-all,
          // so typing would append ("100.00" → "100.00100") instead of replacing.
          setText(display(valueCents));
          setFocused(true);
        }}
        onChange={(e) => {
          const raw = e.target.value.replace(/[^\d.,]/g, "");
          setText(raw);
          onChangeCents(raw ? parseUsdToCents(raw) : null);
        }}
        onBlur={(e) => {
          setFocused(false);
          onBlur?.(e);
        }}
        className={cn(fieldClass, "bg-mv-ink-2 pl-9 font-mono text-lg tabular", className)}
        {...props}
      />
    </div>
  );
});
