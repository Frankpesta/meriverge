"use client";

import { useRef, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { captchaToken, Turnstile, type TurnstileHandle } from "@/components/forms/Turnstile";
import { api } from "@/convex/_generated/api";
import { publicConvex } from "@/lib/convexPublic";
import { errorInfo } from "@/lib/errors";

// Footer.dc.html newsletter input → public.subscribeNewsletter (Turnstile-checked, rate-limited, idempotent).
export function NewsletterForm() {
  const turnstile = useRef<TurnstileHandle>(null);
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!email.trim()) return;
    setBusy(true);
    try {
      const token = await captchaToken(turnstile);
      if (!token) throw new Error("Please complete the security check.");
      await publicConvex().action(api.public.subscribeNewsletter, { email, captchaToken: token });
      setDone(true);
      setEmail("");
    } catch (err) {
      toast.error(errorInfo(err).message);
      turnstile.current?.reset();
    } finally {
      setBusy(false);
    }
  }
  if (done) {
    return (
      <p role="status" className="mt-7 max-w-[340px] rounded-[14px] border border-mv-signal/30 bg-mv-signal/6 px-4 py-3.5 text-sm text-mv-pill-success">
        Thanks — you&apos;re on the list for Meriverge insights.
      </p>
    );
  }
  return (
    <form onSubmit={submit} className="mt-7 max-w-[340px]" noValidate>
      <div className="flex overflow-hidden rounded-[14px] border border-white/14 focus-within:border-mv-crimson">
        <label htmlFor="newsletter-email" className="sr-only">
          Email address
        </label>
        <input id="newsletter-email" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email for insights" className="min-w-0 flex-1 bg-transparent px-4 py-3.5 text-sm focus:outline-none" />
        <button type="submit" disabled={busy} className="bg-mv-crimson px-[18px] text-sm font-semibold text-white disabled:opacity-70">
          {busy ? "…" : "Subscribe"}
        </button>
      </div>
      <Turnstile ref={turnstile} action="newsletter" className="mt-2" />
    </form>
  );
}
