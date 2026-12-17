"use client";

import { useId, useRef, useState, type FormEvent } from "react";
import { FieldError } from "@/components/forms/fields";
import { captchaToken, Turnstile, type TurnstileHandle } from "@/components/forms/Turnstile";
import { api } from "@/convex/_generated/api";
import { publicConvex } from "@/lib/convexPublic";
import { errorInfo } from "@/lib/errors";

// Help.dc.html contact form → public.submitContact (Turnstile, rate-limited, emails the admin notify address).
const SUBJECTS = [
  ["account", "Account & verification"],
  ["deposits", "Deposits"],
  ["withdrawals", "Withdrawals"],
  ["plans", "Plans & EV spots"],
  ["other", "Something else"],
] as const;
type Subject = (typeof SUBJECTS)[number][0];
const fld = "w-full rounded-xl border border-white/12 bg-mv-ink-2 px-4 py-3.5 text-[15px] text-mv-text placeholder:text-mv-dim focus:border-mv-crimson focus:outline-none aria-[invalid=true]:border-mv-danger";
const lbl = "mb-2 block text-xs uppercase tracking-[0.14em] text-mv-muted";

export function ContactForm() {
  const id = useId();
  const turnstile = useRef<TurnstileHandle>(null);
  const [f, setF] = useState({ name: "", phone: "", email: "", subject: "account" as Subject, message: "" });
  const [errors, setErrors] = useState<Partial<Record<"name" | "email" | "message" | "form", string>>>({});
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const errs: typeof errors = {};
    if (f.name.trim().length < 2) errs.name = "Enter your full name.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.trim())) errs.email = "Enter a valid email address.";
    if (f.message.trim().length < 10) errs.message = "Tell us a little more (at least 10 characters).";
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setBusy(true);
    try {
      const token = await captchaToken(turnstile);
      if (!token) throw new Error("Please complete the security check.");
      await publicConvex().action(api.public.submitContact, { ...f, phone: f.phone || undefined, captchaToken: token });
      setSent(true);
    } catch (err) {
      setErrors({ form: errorInfo(err).message });
      turnstile.current?.reset();
    } finally {
      setBusy(false);
    }
  }

  if (sent) {
    return (
      <div role="status" className="mv-rvs flex-[1.4_1_440px] rounded-[28px] bg-mv-ink-3 p-10 text-mv-text">
        <p className="font-display text-2xl font-semibold">Message sent</p>
        <p className="mt-3 leading-relaxed text-mv-text-3">Thanks, {f.name.split(" ")[0]}. The right person on our team will reply to {f.email}.</p>
      </div>
    );
  }

  return (
    <form onSubmit={submit} noValidate aria-label="Contact form" className="mv-rvs grid flex-[1.4_1_440px] grid-cols-1 gap-[18px] rounded-[28px] bg-mv-ink-3 p-6 text-mv-text sm:grid-cols-2 sm:p-10">
      <div className="min-w-0">
        <label htmlFor={`${id}-n`} className={lbl}>
          Full name
        </label>
        <input id={`${id}-n`} className={fld} autoComplete="name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} aria-invalid={!!errors.name || undefined} aria-describedby={`${id}-n-e`} placeholder="Jane Doe" />
        <FieldError id={`${id}-n-e`} message={errors.name} />
      </div>
      <div className="min-w-0">
        <label htmlFor={`${id}-p`} className={lbl}>
          Phone (optional)
        </label>
        <input id={`${id}-p`} type="tel" autoComplete="tel" className={fld} value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} placeholder="+234 …" />
      </div>
      <div className="sm:col-span-2">
        <label htmlFor={`${id}-e`} className={lbl}>
          Email
        </label>
        <input id={`${id}-e`} type="email" autoComplete="email" className={fld} value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} aria-invalid={!!errors.email || undefined} aria-describedby={`${id}-e-e`} placeholder="you@example.com" />
        <FieldError id={`${id}-e-e`} message={errors.email} />
      </div>
      <div className="sm:col-span-2">
        <label htmlFor={`${id}-s`} className={lbl}>
          Subject
        </label>
        <select id={`${id}-s`} className={fld} value={f.subject} onChange={(e) => setF({ ...f, subject: e.target.value as Subject })}>
          {SUBJECTS.map(([k, l]) => (
            <option key={k} value={k}>
              {l}
            </option>
          ))}
        </select>
      </div>
      <div className="sm:col-span-2">
        <label htmlFor={`${id}-m`} className={lbl}>
          Your message
        </label>
        <textarea id={`${id}-m`} rows={5} maxLength={5000} className={`${fld} resize-y`} value={f.message} onChange={(e) => setF({ ...f, message: e.target.value })} aria-invalid={!!errors.message || undefined} aria-describedby={`${id}-m-e`} placeholder="Briefly tell us what you need…" />
        <FieldError id={`${id}-m-e`} message={errors.message} />
      </div>
      <Turnstile ref={turnstile} action="contact" className="sm:col-span-2" />
      {errors.form ? (
        <p role="alert" className="text-[13px] text-mv-danger sm:col-span-2">
          {errors.form}
        </p>
      ) : null}
      <div className="flex flex-wrap items-center justify-between gap-4 sm:col-span-2">
        <span className="text-[13px] text-mv-dim">Never include passwords or 2FA codes.</span>
        <button type="submit" disabled={busy} className="mv-btn rounded-[14px] bg-mv-crimson px-7 py-4 font-semibold text-white disabled:opacity-70">
          {busy ? "Sending…" : "Send message"}
        </button>
      </div>
    </form>
  );
}
