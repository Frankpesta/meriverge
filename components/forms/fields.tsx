"use client";

import { Loader2 } from "lucide-react";
import { forwardRef, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

// Auth/onboarding form primitives matching docs/design/Auth.dc.html (.fld, .lbl, .btn).

export const fieldClass =
  "w-full rounded-[13px] border border-white/12 bg-mv-surface-0 px-4 py-[14px] text-[15px] text-mv-text placeholder:text-mv-dim " +
  "transition-[border-color,box-shadow] duration-200 focus:border-mv-crimson focus:shadow-[0_0_0_4px_rgba(215,38,61,0.18)] focus:outline-none " +
  "aria-[invalid=true]:border-mv-danger disabled:opacity-60";

export function FieldLabel({ htmlFor, children, hint }: { htmlFor: string; children: ReactNode; hint?: ReactNode }) {
  return (
    <label htmlFor={htmlFor} className="mb-2 block text-xs uppercase tracking-[0.12em] text-mv-muted">
      {children}
      {hint ? <span className="ml-1 normal-case tracking-normal text-mv-dim">{hint}</span> : null}
    </label>
  );
}

export function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} role="alert" className="mt-2 text-[13px] text-mv-danger">
      {message}
    </p>
  );
}

export const TextInput = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement> & { invalid?: boolean }>(
  function TextInput({ className, invalid, ...props }, ref) {
    return <input ref={ref} aria-invalid={invalid || undefined} className={cn(fieldClass, className)} {...props} />;
  },
);

export const SelectInput = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement> & { invalid?: boolean }>(
  function SelectInput({ className, invalid, children, ...props }, ref) {
    return (
      <select
        ref={ref}
        aria-invalid={invalid || undefined}
        className={cn(fieldClass, "appearance-none bg-[url('data:image/svg+xml;utf8,<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%2212%22 height=%228%22 viewBox=%220 0 12 8%22><path d=%22M1 1l5 5 5-5%22 stroke=%22%239AA3B2%22 stroke-width=%221.6%22 fill=%22none%22 stroke-linecap=%22round%22/></svg>')] bg-[length:12px_8px] bg-[right_16px_center] bg-no-repeat pr-10", className)}
        {...props}
      >
        {children}
      </select>
    );
  },
);

export const CheckboxField = forwardRef<
  HTMLInputElement,
  Omit<InputHTMLAttributes<HTMLInputElement>, "type"> & { label: ReactNode }
>(function CheckboxField({ label, id, className, ...props }, ref) {
  return (
    <label htmlFor={id} className={cn("flex cursor-pointer items-start gap-3 text-sm leading-relaxed text-mv-text-3", className)}>
      <input ref={ref} id={id} type="checkbox" className="mt-[3px] size-[18px] shrink-0 accent-mv-crimson" {...props} />
      <span>{label}</span>
    </label>
  );
});

export function SubmitButton({
  loading,
  children,
  className,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { loading?: boolean }) {
  return (
    <button
      type="submit"
      disabled={loading || props.disabled}
      aria-busy={loading || undefined}
      className={cn(
        "inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-[14px] bg-mv-crimson px-5 py-4 text-base font-semibold text-white",
        "transition-[transform,box-shadow,opacity] duration-200 hover:-translate-y-0.5 hover:shadow-[0_14px_36px_-10px_rgba(255,77,94,0.75)]",
        "disabled:pointer-events-none disabled:opacity-60 motion-reduce:hover:translate-y-0",
        className,
      )}
      {...props}
    >
      {loading ? <Loader2 className="size-5 animate-spin" aria-hidden="true" /> : null}
      {children}
    </button>
  );
}
