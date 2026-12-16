"use client";

import { useMutation, useQuery } from "convex/react";
import { format, formatDistanceToNowStrict } from "date-fns";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import { Card, SkeletonBlock, StatusPill } from "@/components/dashboard/primitives";
import { FieldError } from "@/components/forms/fields";
import { Button } from "@/components/ui/button";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { ADDRESS_DOC_LABEL, ID_DOC_LABEL } from "@/convex/lib/labels";
import { countryName } from "@/lib/countries";
import { errorInfo } from "@/lib/errors";
import { ConfirmDialog } from "./ConfirmDialog";
import { DocumentGrid } from "./DocumentViewer";

// docs/06 §4–5 + docs/design/AdminKyc.dc.html review panel.
const CHECKS = ["Name matches the account", "Photo and text clearly readable", "ID not expired", "Address document within 3 months"];

export function KycReviewPanel({
  submissionId,
  onDone,
  showHistory = false,
}: {
  submissionId: Id<"kycSubmissions">;
  onDone?: (nextId: Id<"kycSubmissions"> | null) => void;
  showHistory?: boolean;
}) {
  const data = useQuery(api.admin.kyc.get, { submissionId });
  const approve = useMutation(api.admin.kyc.approve);
  const reject = useMutation(api.admin.kyc.reject);
  const [reason, setReason] = useState("");
  const [reasonError, setReasonError] = useState<string>();
  const [dialog, setDialog] = useState<"approve" | "reject" | null>(null);
  const [busy, setBusy] = useState(false);
  const [checked, setChecked] = useState<Record<string, boolean>>({});

  if (data === undefined) return <SkeletonBlock className="h-[640px] w-full" />;
  if (data === null) return <Card className="p-8 text-mv-muted">Submission not found.</Card>;
  const { submission: s, user } = data;
  const pending = s.status === "pending";

  async function act(kind: "approve" | "reject") {
    setBusy(true);
    try {
      const res = kind === "approve" ? await approve({ submissionId }) : await reject({ submissionId, reason });
      toast.success(kind === "approve" ? `${user.name} approved — dashboard unlocked` : `${user.name} rejected — reason sent`);
      setDialog(null);
      setReason("");
      setChecked({});
      onDone?.(res.nextId);
    } catch (err) {
      toast.error(errorInfo(err).message);
    } finally {
      setBusy(false);
    }
  }

  const facts: Array<[string, string]> = [
    ["ID type", ID_DOC_LABEL[s.idDocType]],
    ["ID number", s.idDocNumber],
    ["Address proof", ADDRESS_DOC_LABEL[s.addressDocType]],
    ["Submitted", format(s.submittedAt, "d MMM yyyy, HH:mm")],
  ];

  return (
    <Card className="min-w-0 p-5 sm:p-[26px]">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 items-center gap-4">
          <span className="grid size-14 shrink-0 place-items-center rounded-full bg-[linear-gradient(135deg,#D7263D,#7A1020)] font-display text-[19px] font-semibold">
            {user.initials}
          </span>
          <div className="min-w-0">
            <p className="truncate font-display text-[21px] font-semibold">{user.name}</p>
            <p className="mt-0.5 break-words text-[13px] text-mv-muted">
              {user.email} · {countryName(user.country)} · joined {format(user.joinedAt, "d MMM yyyy")} ·{" "}
              <span className="font-mono">{user.publicRef}</span>
            </p>
          </div>
        </div>
        {pending ? (
          <StatusPill tone="pending">Pending · submitted {formatDistanceToNowStrict(s.submittedAt)} ago</StatusPill>
        ) : s.status === "approved" ? (
          <StatusPill tone="success">Approved{s.reviewedBy ? ` by ${s.reviewedBy}` : ""}</StatusPill>
        ) : (
          <StatusPill tone="danger">Rejected{s.reviewedBy ? ` by ${s.reviewedBy}` : ""}</StatusPill>
        )}
      </div>

      <dl className="mt-[22px] grid grid-cols-1 gap-3 sm:grid-cols-2 2xl:grid-cols-4">
        {facts.map(([k, v]) => (
          <div key={k} className="rounded-xl bg-white/3 p-3.5">
            <dt className="text-[11px] uppercase tracking-[0.12em] text-mv-dim">{k}</dt>
            <dd className="mt-1.5 break-words text-sm font-semibold">{v}</dd>
          </div>
        ))}
      </dl>

      <DocumentGrid className="mt-5" docs={s.files} />

      {s.status === "rejected" && s.rejectionReason ? (
        <p className="mt-5 rounded-xl border border-mv-danger/30 bg-mv-danger/6 px-4 py-3 text-sm text-[#E3B5BA]">
          <b>Reason sent to user:</b> {s.rejectionReason}
        </p>
      ) : null}

      {pending ? (
        <>
          <div className="mt-[22px] flex flex-col gap-5 md:flex-row">
            <fieldset className="m-0 flex-1 rounded-2xl border border-mv-line px-[18px] pb-4 pt-2">
              <legend className="px-1.5 text-xs uppercase tracking-[0.12em] text-mv-muted">Checklist</legend>
              <div className="flex flex-col gap-2.5 text-sm text-mv-text-2">
                {CHECKS.map((c) => (
                  <label key={c} className="flex cursor-pointer items-center gap-2.5">
                    <input
                      type="checkbox"
                      checked={!!checked[c]}
                      onChange={(e) => setChecked({ ...checked, [c]: e.target.checked })}
                      className="size-[17px] accent-mv-signal"
                    />
                    {c}
                  </label>
                ))}
              </div>
            </fieldset>
            <div className="flex flex-1 flex-col gap-2.5">
              <label htmlFor={`reason-${s.id}`} className="text-xs uppercase tracking-[0.12em] text-mv-muted">
                Rejection reason (sent to user)
              </label>
              <textarea
                id={`reason-${s.id}`}
                rows={4}
                value={reason}
                onChange={(e) => {
                  setReason(e.target.value);
                  setReasonError(undefined);
                }}
                placeholder="e.g. Back of ID is blurred — please upload a clearer photo."
                aria-invalid={!!reasonError || undefined}
                aria-describedby={reasonError ? `reason-err-${s.id}` : undefined}
                className="min-h-[110px] flex-1 resize-y rounded-xl border border-white/12 bg-mv-ink-2 px-3.5 py-3 text-sm focus:border-mv-crimson focus:outline-none"
              />
              <FieldError id={`reason-err-${s.id}`} message={reasonError} />
            </div>
          </div>
          <div className="mt-5 flex flex-wrap justify-end gap-2.5">
            <Button
              variant="danger-outline"
              onClick={() => {
                if (reason.trim().length < 10) return setReasonError("Write a reason of at least 10 characters — the user will see it.");
                setDialog("reject");
              }}
            >
              Reject with reason
            </Button>
            <Button variant="success" onClick={() => setDialog("approve")}>
              Approve &amp; unlock dashboard
            </Button>
          </div>
        </>
      ) : null}

      {showHistory && data.history.length > 0 ? (
        <div className="mt-7">
          <p className="text-xs uppercase tracking-[0.12em] text-mv-muted">Previous submissions</p>
          <ul className="mt-2.5 divide-y divide-white/5 rounded-2xl border border-mv-line">
            {data.history.map((h) => (
              <li key={h.id}>
                <Link href={`/admin/kyc/${h.id}`} className="flex items-center justify-between gap-3 px-4 py-3 text-sm hover:bg-white/3">
                  <span>
                    {ID_DOC_LABEL[h.idDocType]} · {ADDRESS_DOC_LABEL[h.addressDocType]}
                    <span className="block text-xs text-mv-dim">{format(h.submittedAt, "d MMM yyyy, HH:mm")}</span>
                  </span>
                  <StatusPill tone={h.status === "approved" ? "success" : h.status === "rejected" ? "danger" : "pending"}>{h.status}</StatusPill>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <ConfirmDialog
        open={dialog === "approve"}
        onOpenChange={(o) => !o && setDialog(null)}
        title={`Approve ${user.name}?`}
        confirmLabel="Approve & unlock"
        tone="success"
        loading={busy}
        onConfirm={() => void act("approve")}
      >
        <p>
          {user.name}&apos;s dashboard unlocks immediately and they&apos;ll get a &ldquo;You&apos;re verified&rdquo; email. This is
          recorded in the audit log with your admin ID.
        </p>
      </ConfirmDialog>
      <ConfirmDialog
        open={dialog === "reject"}
        onOpenChange={(o) => !o && setDialog(null)}
        title={`Reject ${user.name}'s submission?`}
        confirmLabel="Reject & send reason"
        tone="danger"
        loading={busy}
        onConfirm={() => void act("reject")}
      >
        <p>They&apos;ll be emailed this reason and can resubmit:</p>
        <p className="mt-2 rounded-lg bg-white/4 px-3 py-2 text-mv-text-2">{reason}</p>
      </ConfirmDialog>
    </Card>
  );
}
