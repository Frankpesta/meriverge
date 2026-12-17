"use client";

import { useAuthToken } from "@convex-dev/auth/react";
import { format, isToday } from "date-fns";
import { FileText, ImageIcon, Paperclip, X } from "lucide-react";
import { useId, useRef, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { StatusPill, type PillTone } from "@/components/dashboard/primitives";
import { Button } from "@/components/ui/button";
import type { Id } from "@/convex/_generated/dataModel";
import { errorInfo } from "@/lib/errors";
import { cn } from "@/lib/utils";
import { MAX_FILES, useAttachments } from "./useAttachments";

// Support.dc.html conversation: user bubbles right (crimson tint), support left; reply composer with attach + Send.
export const TICKET_STATUS: Record<string, { tone: PillTone; label: string }> = {
  open: { tone: "pending", label: "Open" },
  answered: { tone: "info", label: "Answered" },
  closed: { tone: "neutral", label: "Closed" },
};
export const CATEGORY_LABEL: Record<string, string> = {
  account: "Account",
  verification: "Verification",
  deposits: "Deposits",
  withdrawals: "Withdrawals",
  plans: "Plans",
  other: "Other",
};
export const when = (t: number) => (isToday(t) ? format(t, "HH:mm") : format(t, "d MMM, HH:mm"));

type Message = {
  id: string;
  authorRole: "user" | "admin";
  authorName: string;
  body: string;
  attachments: Array<{ storageId: Id<"_storage">; contentType: string; size: number }>;
  createdAt: number;
};

function AttachmentChip({ storageId, contentType, index }: { storageId: Id<"_storage">; contentType: string; index: number }) {
  const token = useAuthToken();
  const [busy, setBusy] = useState(false);
  const Icon = contentType === "application/pdf" ? FileText : ImageIcon;
  async function open() {
    const site = process.env.NEXT_PUBLIC_CONVEX_SITE_URL;
    if (!site || !token) return;
    // Open the tab synchronously (popup blockers), then point it at a short-lived blob URL.
    const win = window.open("", "_blank");
    setBusy(true);
    try {
      const res = await fetch(`${site}/files/${storageId}`, { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" });
      if (!res.ok) throw new Error("File unavailable");
      const url = URL.createObjectURL(await res.blob());
      if (win) win.location.href = url;
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (err) {
      win?.close();
      toast.error(err instanceof Error ? err.message : "Couldn't open the file");
    } finally {
      setBusy(false);
    }
  }
  return (
    <button type="button" onClick={open} disabled={busy} className="inline-flex items-center gap-1.5 rounded-lg border border-white/12 px-2.5 py-1.5 text-xs text-mv-text-2 hover:bg-white/5">
      <Icon className="size-3.5" aria-hidden="true" />
      Attachment {index + 1}
      <span className="sr-only">(opens in a new tab)</span>
    </button>
  );
}

export function MessageList({ messages, viewer }: { messages: Message[]; viewer: "user" | "admin" }) {
  return (
    <ol className="flex flex-col gap-4" aria-label="Messages">
      {messages.map((m) => {
        const mine = m.authorRole === viewer;
        return (
          <li key={m.id} className={cn("flex max-w-full flex-col motion-safe:animate-[mv-in_.4s_cubic-bezier(.2,.7,.2,1)_both]", mine ? "items-end" : "items-start")}>
            <div className={cn("max-w-[88%] whitespace-pre-wrap break-words rounded-2xl border px-4 py-3.5 text-sm leading-relaxed text-mv-text sm:max-w-[78%]", mine ? "border-mv-crimson/30 bg-mv-crimson/14" : "border-white/7 bg-[#141822]")}>
              {m.body}
              {m.attachments.length ? (
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {m.attachments.map((a, i) => (
                    <AttachmentChip key={a.storageId} index={i} storageId={a.storageId} contentType={a.contentType} />
                  ))}
                </div>
              ) : null}
            </div>
            <span className="mt-1.5 text-[11px] text-mv-dim">
              {m.authorName} · {when(m.createdAt)}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

export function ReplyComposer({ onSend, placeholder = "Write a reply…", label = "Reply" }: { onSend: (body: string, ids: Id<"_storage">[]) => Promise<void>; placeholder?: string; label?: string }) {
  const id = useId();
  const fileRef = useRef<HTMLInputElement>(null);
  const att = useAttachments();
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!body.trim()) return;
    setBusy(true);
    try {
      await onSend(body, att.ids);
      setBody("");
      att.reset();
    } catch (err) {
      toast.error(errorInfo(err).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <form onSubmit={submit} className="border-t border-white/6 px-4 py-4 sm:px-5">
      {att.files.length ? (
        <ul className="mb-2.5 flex flex-wrap gap-1.5" aria-label="Files to send">
          {att.files.map((f) => (
            <li key={f.key} className="inline-flex items-center gap-1.5 rounded-lg bg-white/5 py-1 pl-2.5 pr-1 text-xs">
              <span className="max-w-[160px] truncate">{f.name}</span>
              {f.storageId ? null : <span className="text-mv-dim">uploading…</span>}
              <button type="button" aria-label={`Remove ${f.name}`} className="grid size-6 place-items-center rounded hover:bg-white/10" onClick={() => att.remove(f.key)}>
                <X className="size-3.5" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      <div className="flex items-end gap-2.5">
        <label htmlFor={id} className="sr-only">
          {label}
        </label>
        <textarea
          id={id}
          rows={2}
          value={body}
          maxLength={5000}
          onChange={(e) => setBody(e.target.value)}
          placeholder={placeholder}
          className="min-w-0 flex-1 resize-none rounded-xl border border-white/12 bg-mv-ink-2 px-3.5 py-3 text-sm focus:border-mv-crimson focus:outline-none"
        />
        <input ref={fileRef} type="file" multiple accept="image/jpeg,image/png,image/webp,application/pdf" className="hidden" onChange={(e) => {
          void att.add(e.target.files);
          e.target.value = "";
        }} />
        <button
          type="button"
          aria-label="Attach file"
          disabled={att.files.length >= MAX_FILES}
          onClick={() => fileRef.current?.click()}
          className="grid size-[46px] shrink-0 place-items-center rounded-xl border border-white/12 text-mv-text-2 hover:bg-white/5 disabled:opacity-50"
        >
          <Paperclip className="size-[18px]" aria-hidden="true" />
        </button>
        <Button type="submit" className="h-[46px] px-5" loading={busy} disabled={!body.trim() || att.uploading}>
          Send
        </Button>
      </div>
    </form>
  );
}

export function TicketStatusPill({ status, className }: { status: string; className?: string }) {
  const s = TICKET_STATUS[status] ?? TICKET_STATUS.open;
  return (
    <StatusPill tone={s.tone} className={className}>
      {s.label}
    </StatusPill>
  );
}
