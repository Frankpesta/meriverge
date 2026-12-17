"use client";

import { useMutation } from "convex/react";
import { Paperclip, X } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useId, useRef, useState, type FormEvent } from "react";
import { Card } from "@/components/dashboard/primitives";
import { FieldError } from "@/components/forms/fields";
import { Button } from "@/components/ui/button";
import { api } from "@/convex/_generated/api";
import { errorInfo } from "@/lib/errors";
import { CATEGORY_LABEL } from "./TicketThread";
import { MAX_FILES, useAttachments } from "./useAttachments";

// docs/05 §15: category, subject, message with count, ≤ 3 attachments, related reference (prefilled from ?ref=).
type Category = "account" | "verification" | "deposits" | "withdrawals" | "plans" | "other";
const fld = "w-full rounded-[11px] border border-white/12 bg-mv-ink-2 px-3.5 py-3 text-sm text-mv-text placeholder:text-mv-dim focus:border-mv-crimson focus:outline-none";
const lbl = "mb-[7px] block text-[11px] uppercase tracking-[0.12em] text-mv-muted";
const fromRef = (ref: string): Category =>
  ref.startsWith("DEP") ? "deposits" : ref.startsWith("WDR") ? "withdrawals" : ref.startsWith("INV") || ref.startsWith("ERN") || ref.startsWith("MAT") ? "plans" : "other";

export function NewTicketForm() {
  const id = useId();
  const router = useRouter();
  const params = useSearchParams();
  const create = useMutation(api.support.createTicket);
  const att = useAttachments();
  const fileRef = useRef<HTMLInputElement>(null);
  const initialRef = (params.get("ref") ?? "").toUpperCase();
  const initialCat = params.get("category");
  const [category, setCategory] = useState<Category>(initialCat && initialCat in CATEGORY_LABEL ? (initialCat as Category) : initialRef ? fromRef(initialRef) : "other");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [ref, setRef] = useState(initialRef);
  const [errors, setErrors] = useState<{ subject?: string; body?: string; form?: string }>({});
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const errs: typeof errors = {};
    if (subject.trim().length < 4) errs.subject = "Give your ticket a subject (at least 4 characters).";
    if (!body.trim()) errs.body = "Tell us what's going on.";
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setBusy(true);
    try {
      const res = await create({ subject, category, body, relatedRef: ref.trim() || undefined, attachmentIds: att.ids });
      router.push(`/dashboard/support/${res.ticketId}`);
    } catch (err) {
      setErrors({ form: errorInfo(err).message });
      setBusy(false);
    }
  }

  return (
    <Card className="max-w-[720px] p-5 sm:p-7">
      <form onSubmit={submit} noValidate className="flex flex-col gap-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className={lbl} htmlFor={`${id}-cat`}>
              Category
            </label>
            <select id={`${id}-cat`} className={fld} value={category} onChange={(e) => setCategory(e.target.value as Category)}>
              {Object.entries(CATEGORY_LABEL).map(([k, l]) => (
                <option key={k} value={k}>
                  {l}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={lbl} htmlFor={`${id}-ref`}>
              Related reference (optional)
            </label>
            <input id={`${id}-ref`} className={`${fld} font-mono`} value={ref} onChange={(e) => setRef(e.target.value.toUpperCase())} placeholder="DEP-000123" />
          </div>
        </div>
        <div>
          <label className={lbl} htmlFor={`${id}-subject`}>
            Subject
          </label>
          <input id={`${id}-subject`} className={fld} value={subject} maxLength={120} onChange={(e) => setSubject(e.target.value)} aria-invalid={!!errors.subject || undefined} aria-describedby={`${id}-subject-err`} />
          <FieldError id={`${id}-subject-err`} message={errors.subject} />
        </div>
        <div>
          <label className={lbl} htmlFor={`${id}-body`}>
            Message
          </label>
          <textarea id={`${id}-body`} rows={7} className={`${fld} resize-y`} value={body} maxLength={5000} onChange={(e) => setBody(e.target.value)} aria-invalid={!!errors.body || undefined} aria-describedby={`${id}-body-err ${id}-count`} />
          <p id={`${id}-count`} className="mt-1.5 text-right text-xs text-mv-dim">
            {body.length.toLocaleString("en-US")} / 5,000
          </p>
          <FieldError id={`${id}-body-err`} message={errors.body} />
        </div>
        <div>
          <span className={lbl}>Attachments (optional, up to 3)</span>
          <div className="flex flex-wrap items-center gap-2">
            {att.files.map((f) => (
              <span key={f.key} className="inline-flex items-center gap-1.5 rounded-lg bg-white/5 py-1 pl-2.5 pr-1 text-xs">
                <span className="max-w-[180px] truncate">{f.name}</span>
                {f.storageId ? null : <span className="text-mv-dim">uploading…</span>}
                <button type="button" aria-label={`Remove ${f.name}`} className="grid size-6 place-items-center rounded hover:bg-white/10" onClick={() => att.remove(f.key)}>
                  <X className="size-3.5" aria-hidden="true" />
                </button>
              </span>
            ))}
            {att.files.length < MAX_FILES ? (
              <Button type="button" variant="secondary" size="sm" onClick={() => fileRef.current?.click()}>
                <Paperclip className="size-4" aria-hidden="true" /> Add file
              </Button>
            ) : null}
            <input ref={fileRef} type="file" multiple accept="image/jpeg,image/png,image/webp,application/pdf" className="hidden" aria-label="Add attachment" onChange={(e) => {
              void att.add(e.target.files);
              e.target.value = "";
            }} />
          </div>
          <p className="mt-1.5 text-xs text-mv-dim">JPG, PNG, WEBP or PDF · max 10 MB each. Never send your password or 2FA codes.</p>
        </div>
        {errors.form ? (
          <p role="alert" className="text-[13px] text-mv-danger">
            {errors.form}
          </p>
        ) : null}
        <Button type="submit" loading={busy} disabled={att.uploading} className="self-start">
          Send ticket
        </Button>
      </form>
    </Card>
  );
}
