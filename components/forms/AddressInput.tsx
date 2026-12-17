"use client";

import { ClipboardPaste } from "lucide-react";
import { forwardRef, type InputHTMLAttributes } from "react";
import { isValidAddress, NETWORKS, type NetworkKey } from "@/lib/explorers";
import { cn } from "@/lib/utils";
import { fieldClass } from "./fields";

// docs/08 §5 AddressInput: mono, paste button, per-network validation.
export const AddressInput = forwardRef<
  HTMLInputElement,
  Omit<InputHTMLAttributes<HTMLInputElement>, "value" | "onChange"> & { value: string; onChange: (v: string) => void; networkKey: string; helpId: string }
>(function AddressInput({ value, onChange, networkKey, helpId, className, ...props }, ref) {
  const label = NETWORKS[networkKey as NetworkKey]?.label ?? "this network";
  const invalid = value.trim() !== "" && !isValidAddress(networkKey, value);
  return (
    <div>
      <div className="flex gap-2">
        <input
          ref={ref}
          value={value}
          onChange={(e) => onChange(e.target.value.trim())}
          spellCheck={false}
          autoComplete="off"
          autoCapitalize="off"
          aria-invalid={invalid || undefined}
          aria-describedby={helpId}
          className={cn(fieldClass, "min-w-0 flex-1 bg-mv-ink-2 font-mono text-sm", className)}
          {...props}
        />
        <button
          type="button"
          aria-label="Paste address"
          onClick={() => void navigator.clipboard.readText().then((t) => onChange(t.trim())).catch(() => undefined)}
          className="grid w-12 shrink-0 place-items-center rounded-xl border border-white/12 bg-white/4 text-mv-text hover:bg-white/8"
        >
          <ClipboardPaste className="size-[18px]" aria-hidden="true" />
        </button>
      </div>
      <p id={helpId} className={cn("mt-1.5 text-xs", invalid ? "text-mv-danger" : "text-mv-dim")}>
        {invalid ? `That isn't a valid ${label} address.` : `Paste a ${label} address you control. Sending to the wrong network can't be undone.`}
      </p>
    </div>
  );
});
