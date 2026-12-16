"use client";

import { useRef, type ClipboardEvent, type KeyboardEvent } from "react";
import { cn } from "@/lib/utils";

// Six boxes, auto-advance, backspace to previous, paste-to-fill (docs/08 §5 OtpInput).
export function OtpInput({
  value,
  onChange,
  onComplete,
  length = 6,
  disabled,
  invalid,
  idPrefix = "otp",
  autoFocus,
  label = "Verification code",
}: {
  value: string;
  onChange: (value: string) => void;
  onComplete?: (value: string) => void;
  length?: number;
  disabled?: boolean;
  invalid?: boolean;
  idPrefix?: string;
  autoFocus?: boolean;
  label?: string;
}) {
  const refs = useRef<Array<HTMLInputElement | null>>([]);
  const digits = Array.from({ length }, (_, i) => value[i] ?? "");

  function commit(next: string) {
    const clean = next.replace(/\D/g, "").slice(0, length);
    onChange(clean);
    if (clean.length === length) onComplete?.(clean);
    return clean;
  }

  function setAt(i: number, d: string) {
    const arr = digits.slice();
    arr[i] = d;
    const joined = arr.join("").slice(0, length);
    commit(joined);
  }

  function onKeyDown(i: number, e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Backspace" && !digits[i] && i > 0) {
      e.preventDefault();
      setAt(i - 1, "");
      refs.current[i - 1]?.focus();
    } else if (e.key === "ArrowLeft" && i > 0) {
      refs.current[i - 1]?.focus();
    } else if (e.key === "ArrowRight" && i < length - 1) {
      refs.current[i + 1]?.focus();
    }
  }

  function onPaste(e: ClipboardEvent<HTMLInputElement>) {
    const text = e.clipboardData.getData("text").replace(/\D/g, "");
    if (!text) return;
    e.preventDefault();
    const clean = commit(text);
    refs.current[Math.min(clean.length, length - 1)]?.focus();
  }

  return (
    <div role="group" aria-label={label} className="flex justify-between gap-2 sm:gap-3">
      {digits.map((d, i) => (
        <input
          key={i}
          ref={(el) => {
            refs.current[i] = el;
          }}
          id={`${idPrefix}-${i}`}
          aria-label={`Digit ${i + 1} of ${length}`}
          inputMode="numeric"
          autoComplete={i === 0 ? "one-time-code" : "off"}
          pattern="[0-9]*"
          disabled={disabled}
          autoFocus={autoFocus && i === 0}
          value={d}
          aria-invalid={invalid || undefined}
          onPaste={onPaste}
          onKeyDown={(e) => onKeyDown(i, e)}
          onChange={(e) => {
            const v = e.target.value.replace(/\D/g, "");
            if (v.length > 1) {
              const clean = commit(digits.slice(0, i).join("") + v);
              refs.current[Math.min(clean.length, length - 1)]?.focus();
              return;
            }
            setAt(i, v);
            if (v && i < length - 1) refs.current[i + 1]?.focus();
          }}
          className={cn(
            "h-14 w-full min-w-0 max-w-14 rounded-[13px] border border-white/12 bg-mv-surface-0 text-center font-mono text-2xl text-mv-text tabular",
            "transition-[border-color,box-shadow] focus:border-mv-crimson focus:shadow-[0_0_0_4px_rgba(215,38,61,0.18)] focus:outline-none",
            "aria-[invalid=true]:border-mv-danger disabled:opacity-60",
          )}
        />
      ))}
    </div>
  );
}
