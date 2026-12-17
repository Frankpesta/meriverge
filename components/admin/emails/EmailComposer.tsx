"use client";

import { useAction, useMutation, useQuery } from "convex/react";
import { Monitor, Smartphone } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/admin/ConfirmDialog";
import { Card, CardTitle, SkeletonBlock } from "@/components/dashboard/primitives";
import { Button } from "@/components/ui/button";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { useMinuteNow } from "@/hooks/useMinuteNow";
import { errorInfo } from "@/lib/errors";
import { cn } from "@/lib/utils";
import { RichTextEditor, type DocJson } from "./RichTextEditor";

// docs/06 §15 composer: audience → content → live preview (real layout, sandboxed iframe) → save / test / schedule / send.
type Segment = "kyc_approved" | "kyc_pending" | "active_investors" | "no_deposits";
type Audience = { kind: "user"; userId: Id<"users"> } | { kind: "all" } | { kind: "segment"; segment: Segment };
const SEGMENTS: Array<[Segment, string]> = [
  ["kyc_approved", "KYC approved"],
  ["kyc_pending", "KYC pending"],
  ["active_investors", "Active investors"],
  ["no_deposits", "No deposits yet"],
];
const fld = "w-full rounded-[11px] border border-white/12 bg-mv-ink-2 px-3.5 py-3 text-sm text-mv-text placeholder:text-mv-dim focus:border-mv-crimson focus:outline-none";
const lbl = "mb-[7px] block text-[11px] uppercase tracking-[0.12em] text-mv-muted";
const LAGOS_OFFSET_MS = 60 * 60_000; // Africa/Lagos is UTC+1 all year (no DST).

/** "2026-12-20T09:30" entered as Lagos time → UTC ms. */
const lagosToUtc = (local: string) => Date.parse(`${local}:00Z`) - LAGOS_OFFSET_MS;

export function EmailComposerPage() {
  const params = useSearchParams();
  const draftId = params.get("draft");
  const draft = useQuery(api.admin.emails.get, draftId ? { campaignId: draftId } : "skip");
  if (draftId && draft === undefined) return <SkeletonBlock className="h-[720px]" />;
  if (draftId && (draft === null || (draft && draft.status !== "draft" && draft.status !== "scheduled"))) {
    return <Card className="p-8 text-mv-muted">This email can no longer be edited.</Card>;
  }
  const userId = params.get("userId") as Id<"users"> | null;
  return (
    <EmailComposer
      key={draft?.id ?? "new"}
      initial={
        draft
          ? {
              id: draft.id,
              subject: draft.subject,
              preheader: draft.preheader ?? "",
              bodyJson: (draft.bodyJson as DocJson) ?? null,
              ctaLabel: draft.ctaLabel ?? "",
              ctaUrl: draft.ctaUrl ?? "",
              audience: draft.audience as Audience,
            }
          : { id: null, subject: "", preheader: "", bodyJson: null, ctaLabel: "", ctaUrl: "", audience: userId ? { kind: "user", userId } : { kind: "all" } }
      }
    />
  );
}

type Initial = { id: Id<"emailCampaigns"> | null; subject: string; preheader: string; bodyJson: DocJson | null; ctaLabel: string; ctaUrl: string; audience: Audience };

function EmailComposer({ initial }: { initial: Initial }) {
  const id = useId();
  const router = useRouter();
  const [campaignId, setCampaignId] = useState(initial.id);
  const [audience, setAudience] = useState<Audience>(initial.audience);
  const [subject, setSubject] = useState(initial.subject);
  const [preheader, setPreheader] = useState(initial.preheader);
  const [bodyJson, setBody] = useState<DocJson | null>(initial.bodyJson);
  const [ctaLabel, setCtaLabel] = useState(initial.ctaLabel);
  const [ctaUrl, setCtaUrl] = useState(initial.ctaUrl);
  const [busy, setBusy] = useState<null | "save" | "test" | "schedule" | "send">(null);
  const [confirmSend, setConfirmSend] = useState(false);
  const [when, setWhen] = useState("");
  const subjectRef = useRef<HTMLInputElement>(null);

  const create = useMutation(api.admin.emails.createDraft);
  const update = useMutation(api.admin.emails.updateDraft);
  const sendNow = useMutation(api.admin.emails.sendNow);
  const schedule = useMutation(api.admin.emails.schedule);
  const sendTest = useAction(api.admin.emailsNode.sendTest);
  const recipients = useQuery(api.admin.emails.previewRecipients, audience.kind === "user" && !audience.userId ? "skip" : { audience });

  const content = { subject, preheader: preheader || undefined, bodyJson, ctaLabel: ctaLabel || undefined, ctaUrl: ctaUrl || undefined, audience };

  async function save(): Promise<Id<"emailCampaigns">> {
    if (campaignId) {
      await update({ campaignId, ...content });
      return campaignId;
    }
    const newId = await create(content);
    setCampaignId(newId);
    router.replace(`/admin/emails/new?draft=${newId}`);
    return newId;
  }

  async function run(kind: NonNullable<typeof busy>, fn: () => Promise<string | void>) {
    setBusy(kind);
    try {
      const msg = await fn();
      if (msg) toast.success(msg);
    } catch (err) {
      toast.error(errorInfo(err).message);
    } finally {
      setBusy(null);
    }
  }

  function insertMerge(field: string) {
    const el = subjectRef.current;
    const token = `{{${field}}}`;
    if (!el) return setSubject((s) => s + token);
    const start = el.selectionStart ?? subject.length;
    const end = el.selectionEnd ?? subject.length;
    setSubject(subject.slice(0, start) + token + subject.slice(end));
  }

  const broadcast = audience.kind !== "user";
  return (
    <div className="flex flex-col gap-5 2xl:flex-row 2xl:items-start">
      <div className="flex min-w-0 flex-col gap-5 2xl:flex-[1_1_0]">
        <Card className="p-5 sm:p-6" aria-labelledby={`${id}-aud`}>
          <CardTitle>
            <span id={`${id}-aud`}>1 · Audience</span>
          </CardTitle>
          <div role="radiogroup" aria-label="Audience" className="mt-4 flex flex-wrap gap-1 rounded-xl bg-white/4 p-1">
            {(
              [
                ["user", "Single user"],
                ["all", "All users"],
                ["segment", "Segment"],
              ] as const
            ).map(([k, l]) => (
              <button
                key={k}
                type="button"
                role="radio"
                aria-checked={audience.kind === k}
                onClick={() => setAudience(k === "all" ? { kind: "all" } : k === "segment" ? { kind: "segment", segment: "kyc_approved" } : audience.kind === "user" ? audience : ({ kind: "user", userId: "" as Id<"users"> } as Audience))}
                className={cn("min-h-9 flex-1 rounded-[9px] px-3 text-[13px] font-semibold", audience.kind === k ? "bg-mv-crimson text-white" : "text-mv-muted hover:text-mv-text")}
              >
                {l}
              </button>
            ))}
          </div>
          {audience.kind === "user" ? <UserPicker value={audience.userId || null} onChange={(userId) => setAudience({ kind: "user", userId })} /> : null}
          {audience.kind === "segment" ? (
            <div className="mt-4">
              <label className={lbl} htmlFor={`${id}-seg`}>
                Segment
              </label>
              <select id={`${id}-seg`} className={fld} value={audience.segment} onChange={(e) => setAudience({ kind: "segment", segment: e.target.value as Segment })}>
                {SEGMENTS.map(([k, l]) => (
                  <option key={k} value={k}>
                    {l}
                  </option>
                ))}
              </select>
            </div>
          ) : null}
          <p className="mt-3 text-sm text-mv-text-2" aria-live="polite">
            {audience.kind === "user" && !audience.userId
              ? "Pick a customer."
              : recipients === undefined
                ? "Counting recipients…"
                : `${recipients.count.toLocaleString("en-US")}${recipients.capped ? "+" : ""} recipient${recipients.count === 1 ? "" : "s"}${recipients.names.length ? ` · ${recipients.names.slice(0, 3).join(", ")}${recipients.count > 3 ? "…" : ""}` : ""}`}
          </p>
          {broadcast ? (
            <p className="mt-1 text-xs text-mv-dim">
              Users who opted out of announcements are skipped for broadcasts{recipients?.optedOut ? ` (${recipients.optedOut} opted out)` : ""}. Suspended users are excluded.
            </p>
          ) : (
            <p className="mt-1 text-xs text-mv-dim">Direct emails always send (account communication) and also appear in the user&apos;s notifications.</p>
          )}
        </Card>

        <Card className="flex flex-col gap-4 p-5 sm:p-6" aria-labelledby={`${id}-content`}>
          <CardTitle>
            <span id={`${id}-content`}>2 · Content</span>
          </CardTitle>
          <div>
            <label className={lbl} htmlFor={`${id}-subject`}>
              Subject
            </label>
            <input ref={subjectRef} id={`${id}-subject`} className={fld} value={subject} maxLength={120} onChange={(e) => setSubject(e.target.value)} />
            <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs text-mv-dim">
              Insert:
              {["firstName", "lastName", "email"].map((f) => (
                <button key={f} type="button" onClick={() => insertMerge(f)} className="rounded-md border border-white/12 px-2 py-1 font-mono text-[11px] text-mv-text-2 hover:bg-white/5">
                  {`{{${f}}}`}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className={lbl} htmlFor={`${id}-pre`}>
              Preheader (optional)
            </label>
            <input id={`${id}-pre`} className={fld} value={preheader} maxLength={150} onChange={(e) => setPreheader(e.target.value)} placeholder="Shown next to the subject in the inbox" />
          </div>
          <div>
            <span className={lbl} id={`${id}-body`}>
              Message
            </span>
            <RichTextEditor value={bodyJson} onChange={setBody} labelledBy={`${id}-body`} />
            <p className="mt-1.5 text-xs text-mv-dim">Merge fields like {"{{firstName}}"} work in the message too. Never include balances in broadcasts.</p>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_2fr]">
            <div>
              <label className={lbl} htmlFor={`${id}-cta`}>
                Button label (optional)
              </label>
              <input id={`${id}-cta`} className={fld} value={ctaLabel} maxLength={40} onChange={(e) => setCtaLabel(e.target.value)} />
            </div>
            <div>
              <label className={lbl} htmlFor={`${id}-url`}>
                Button link
              </label>
              <input id={`${id}-url`} className={fld} value={ctaUrl} onChange={(e) => setCtaUrl(e.target.value)} placeholder="https://merivergesolutions.com/…" />
            </div>
          </div>
        </Card>

        <Card className="flex flex-wrap items-end gap-2.5 p-5 sm:p-6">
          <Button variant="secondary" loading={busy === "save"} onClick={() =>
              run("save", async () => {
                await save();
                return "Draft saved";
              })
            }>
            Save draft
          </Button>
          <Button
            variant="secondary"
            loading={busy === "test"}
            onClick={() =>
              run("test", async () => {
                const cid = await save();
                await sendTest({ campaignId: cid });
                return "Test sent to your inbox";
              })
            }
          >
            Send test to me
          </Button>
          <div className="flex flex-wrap items-end gap-2">
            <label className="flex flex-col text-[11px] uppercase tracking-[0.12em] text-mv-dim">
              Schedule (Lagos time)
              <input type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} className="min-h-11 rounded-xl border border-white/12 bg-mv-ink-2 px-3 text-sm normal-case tracking-normal text-mv-text" />
            </label>
            <Button
              variant="secondary"
              disabled={!when}
              loading={busy === "schedule"}
              onClick={() =>
                run("schedule", async () => {
                  const cid = await save();
                  await schedule({ campaignId: cid, scheduledFor: lagosToUtc(when) });
                  router.push(`/admin/emails/${cid}`);
                  return "Email scheduled";
                })
              }
            >
              Schedule
            </Button>
          </div>
          <Button className="ml-auto" disabled={audience.kind === "user" && !audience.userId} onClick={() => setConfirmSend(true)}>
            Send now
          </Button>
        </Card>
      </div>

      <PreviewPane content={content} />

      <ConfirmDialog
        open={confirmSend}
        onOpenChange={setConfirmSend}
        title="Send this email now?"
        confirmLabel="Send now"
        loading={busy === "send"}
        onConfirm={() =>
          run("send", async () => {
            const cid = await save();
            await sendNow({ campaignId: cid });
            setConfirmSend(false);
            router.push(`/admin/emails/${cid}`);
            return "Sending started";
          })
        }
      >
        <p>
          “{subject || "(no subject)"}” goes to <b>{recipients ? `${recipients.count.toLocaleString("en-US")}${recipients.capped ? "+" : ""}` : "…"}</b> recipient
          {recipients?.count === 1 ? "" : "s"}. This can&apos;t be undone.
        </p>
      </ConfirmDialog>
    </div>
  );
}

function UserPicker({ value, onChange }: { value: Id<"users"> | null; onChange: (id: Id<"users">) => void }) {
  const id = useId();
  const now = useMinuteNow();
  const [term, setTerm] = useState("");
  const results = useQuery(api.admin.emails.searchUsers, term.trim().length >= 2 ? { term } : "skip");
  const chosen = useQuery(api.admin.users.get, value ? { userId: value, now } : "skip");
  return (
    <div className="mt-4">
      <label className={lbl} htmlFor={id}>
        Customer
      </label>
      {chosen ? (
        <p className="mb-2 text-sm">
          <b>{chosen.name}</b> <span className="text-mv-dim">· {chosen.email}</span>
        </p>
      ) : null}
      <input id={id} role="combobox" aria-expanded={!!results?.length} aria-controls={`${id}-list`} className={fld} value={term} onChange={(e) => setTerm(e.target.value)} placeholder="Search by name, email or MV- reference" autoComplete="off" />
      {results?.length ? (
        <ul id={`${id}-list`} role="listbox" className="mt-1.5 overflow-hidden rounded-xl border border-white/10">
          {results.map((u) => (
            <li key={u.id} role="option" aria-selected={u.id === value}>
              <button
                type="button"
                onClick={() => {
                  onChange(u.id);
                  setTerm("");
                }}
                className="flex w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left text-sm hover:bg-white/5"
              >
                <span>
                  {u.name} <span className="text-mv-dim">· {u.email}</span>
                </span>
                <span className="font-mono text-xs text-mv-dim">{u.publicRef}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

type PreviewContent = { subject: string; preheader?: string; bodyJson: DocJson | null; ctaLabel?: string; ctaUrl?: string; audience: Audience };

/** Rendered by the real React Email layout on the server; shown in a fully sandboxed iframe (sandbox=""). */
export function PreviewPane({ content }: { content: PreviewContent }) {
  const render = useAction(api.admin.emailsNode.renderPreview);
  const [html, setHtml] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [device, setDevice] = useState<"desktop" | "mobile">("desktop");
  const key = JSON.stringify(content);
  useEffect(() => {
    const audience = content.audience.kind === "user" && !content.audience.userId ? ({ kind: "all" } as const) : content.audience;
    const timer = setTimeout(() => {
      render({ ...content, audience, subject: content.subject || "(no subject)", bodyJson: content.bodyJson ?? { type: "doc", content: [] } })
        .then((r) => {
          setHtml(r.html);
          setError(null);
        })
        .catch((err: unknown) => setError(errorInfo(err).message));
    }, 700);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- re-render only when the content changes
  }, [key]);
  return (
    <Card className="min-w-0 p-4 sm:p-5 2xl:sticky 2xl:top-6 2xl:flex-[1_1_0]" aria-label="Preview">
      <div className="flex items-center justify-between gap-3">
        <CardTitle>Preview</CardTitle>
        <div role="radiogroup" aria-label="Preview width" className="flex gap-1 rounded-xl bg-white/4 p-1">
          {(
            [
              ["desktop", Monitor],
              ["mobile", Smartphone],
            ] as const
          ).map(([k, Icon]) => (
            <button key={k} type="button" role="radio" aria-checked={device === k} aria-label={k === "desktop" ? "Desktop" : "Mobile"} onClick={() => setDevice(k)} className={cn("grid size-8 place-items-center rounded-lg", device === k ? "bg-mv-crimson text-white" : "text-mv-muted")}>
              <Icon className="size-4" aria-hidden="true" />
            </button>
          ))}
        </div>
      </div>
      <p className="mt-1 text-xs text-mv-dim">Sample merge data uses your own name.</p>
      <div className="mt-3 overflow-x-auto rounded-xl bg-mv-ink p-2">
        {error ? (
          <p className="p-6 text-sm text-mv-danger">{error}</p>
        ) : html === null ? (
          <SkeletonBlock className="h-[560px]" />
        ) : (
          <iframe title="Email preview" sandbox="" srcDoc={html} className="mx-auto block h-[640px] rounded-lg bg-mv-ink" style={{ width: device === "desktop" ? 640 : 375, maxWidth: "100%" }} />
        )}
      </div>
    </Card>
  );
}
