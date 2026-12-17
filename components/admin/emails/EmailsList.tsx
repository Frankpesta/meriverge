"use client";

import { useAction, useMutation, usePaginatedQuery, useQuery } from "convex/react";
import { format } from "date-fns";
import { Mail } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/admin/ConfirmDialog";
import { Card, CardTitle, EmptyState, SkeletonBlock, StatusPill, type PillTone } from "@/components/dashboard/primitives";
import { Button } from "@/components/ui/button";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { errorInfo } from "@/lib/errors";
import { cn } from "@/lib/utils";
import { PreviewPane, type DocJson } from "./shared";

// docs/06 §15 list + detail.
export const CAMPAIGN_STATUS: Record<string, { tone: PillTone; label: string }> = {
  draft: { tone: "neutral", label: "Draft" },
  scheduled: { tone: "pending", label: "Scheduled" },
  sending: { tone: "info", label: "Sending" },
  sent: { tone: "success", label: "Sent" },
  failed: { tone: "danger", label: "Failed" },
  cancelled: { tone: "neutral", label: "Cancelled" },
};
const progress = (c: { sentCount: number; failedCount: number; skippedCount: number; recipientCount: number }) =>
  c.recipientCount ? Math.min(100, Math.round(((c.sentCount + c.failedCount + c.skippedCount) / (c.recipientCount + c.skippedCount)) * 100)) : 0;

export function EmailsList() {
  const { results, status, loadMore } = usePaginatedQuery(api.admin.emails.list, {}, { initialNumItems: 25 });
  return (
    <Card className="py-2">
      <div className="flex items-center justify-between px-5 pb-2 pt-3">
        <CardTitle>Emails</CardTitle>
        <Button asChild size="sm">
          <Link href="/admin/emails/new">New email</Link>
        </Button>
      </div>
      {status === "LoadingFirstPage" ? (
        <SkeletonBlock className="mx-5 my-3 h-48" />
      ) : results.length === 0 ? (
        <EmptyState icon={Mail} title="No emails yet" body="Write to one customer or a whole segment." />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] border-collapse text-sm">
            <thead>
              <tr className="text-left text-[11px] uppercase tracking-[0.12em] text-mv-dim">
                <th className="px-5 py-3 font-medium">Subject</th>
                <th className="px-2.5 py-3 font-medium">Audience</th>
                <th className="px-2.5 py-3 font-medium">Status</th>
                <th className="px-2.5 py-3 text-right font-medium">Recipients</th>
                <th className="px-2.5 py-3 text-right font-medium">Sent / failed / skipped</th>
                <th className="px-2.5 py-3 font-medium">When</th>
                <th className="px-5 py-3 font-medium">By</th>
              </tr>
            </thead>
            <tbody>
              {results.map((c) => (
                <tr key={c.id} className="border-t border-white/5 hover:bg-white/3">
                  <td className="max-w-[280px] px-5 py-3">
                    <Link href={`/admin/emails/${c.id}`} className="block truncate font-semibold hover:underline">
                      {c.subject}
                    </Link>
                  </td>
                  <td className="px-2.5 py-3">
                    <StatusPill tone={c.audience.kind === "user" ? "info" : "neutral"}>{c.audienceLabel}</StatusPill>
                  </td>
                  <td className="px-2.5 py-3">
                    <StatusPill tone={CAMPAIGN_STATUS[c.status].tone}>
                      {CAMPAIGN_STATUS[c.status].label}
                      {c.status === "sending" ? ` · ${progress(c)}%` : ""}
                    </StatusPill>
                  </td>
                  <td className="px-2.5 py-3 text-right font-mono tabular">{c.recipientCount || "—"}</td>
                  <td className="px-2.5 py-3 text-right font-mono tabular text-mv-muted">
                    {c.sentCount} / {c.failedCount} / {c.skippedCount}
                  </td>
                  <td className="px-2.5 py-3 text-[13px] text-mv-muted">
                    {c.sentAt ? format(c.sentAt, "d MMM, HH:mm") : c.scheduledFor ? `For ${format(c.scheduledFor, "d MMM, HH:mm")}` : format(c.createdAt, "d MMM, HH:mm")}
                  </td>
                  <td className="px-5 py-3 text-[13px] text-mv-muted">{c.createdBy}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {status === "CanLoadMore" ? (
        <div className="px-5 py-3">
          <Button variant="ghost" size="sm" onClick={() => loadMore(25)}>
            Load more
          </Button>
        </div>
      ) : null}
    </Card>
  );
}

export function EmailDetail({ campaignId }: { campaignId: string }) {
  const router = useRouter();
  const c = useQuery(api.admin.emails.get, { campaignId });
  const cancel = useMutation(api.admin.emails.cancel);
  const duplicate = useMutation(api.admin.emails.duplicate);
  const sendTest = useAction(api.admin.emailsNode.sendTest);
  const [filter, setFilter] = useState<"" | "sent" | "failed" | "skipped">("");
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [busy, setBusy] = useState(false);
  const deliveries = usePaginatedQuery(api.admin.emails.deliveries, c ? { campaignId: c.id, status: filter || undefined } : "skip", { initialNumItems: 50 });

  if (c === undefined) return <SkeletonBlock className="h-[640px]" />;
  if (c === null) return <Card><EmptyState icon={Mail} title="Email not found" /></Card>;
  const editable = c.status === "draft" || c.status === "scheduled";
  const act = async (fn: () => Promise<unknown>, ok: string) => {
    setBusy(true);
    try {
      await fn();
      toast.success(ok);
    } catch (err) {
      toast.error(errorInfo(err).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-5">
      <Card className="p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <StatusPill tone={CAMPAIGN_STATUS[c.status].tone}>{CAMPAIGN_STATUS[c.status].label}</StatusPill>
              <StatusPill tone={c.audience.kind === "user" ? "info" : "neutral"}>{c.audienceLabel}</StatusPill>
            </div>
            <h2 className="mt-2 font-display text-xl font-semibold">{c.subject}</h2>
            <p className="mt-1 text-[13px] text-mv-dim">
              Created by {c.createdBy} · {format(c.createdAt, "d MMM yyyy, HH:mm")}
              {c.scheduledFor && c.status === "scheduled" ? ` · scheduled for ${format(c.scheduledFor, "d MMM yyyy, HH:mm")}` : ""}
              {c.sentAt ? ` · finished ${format(c.sentAt, "d MMM yyyy, HH:mm")}` : ""}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {editable ? (
              <Button asChild variant="secondary" size="sm">
                <Link href={`/admin/emails/new?draft=${c.id}`}>Edit</Link>
              </Button>
            ) : null}
            <Button variant="secondary" size="sm" disabled={busy} onClick={() => act(() => sendTest({ campaignId: c.id }), "Test sent to your inbox")}>
              Send test to me
            </Button>
            <Button
              variant="secondary"
              size="sm"
              disabled={busy}
              onClick={() =>
                act(async () => {
                  const id = await duplicate({ campaignId: c.id });
                  router.push(`/admin/emails/new?draft=${id}`);
                }, "Copied to a new draft")
              }
            >
              Duplicate
            </Button>
            {editable ? (
              <Button variant="danger-outline" size="sm" onClick={() => setConfirmCancel(true)}>
                Cancel email
              </Button>
            ) : null}
          </div>
        </div>
        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {(
            [
              ["Recipients", c.recipientCount],
              ["Sent", c.sentCount],
              ["Failed", c.failedCount],
              ["Skipped (opted out)", c.skippedCount],
            ] as const
          ).map(([k, v]) => (
            <div key={k} className="rounded-xl bg-white/3.5 p-3.5">
              <p className="text-xs text-mv-muted">{k}</p>
              <p className="mt-1 font-display text-xl font-semibold tabular">{v.toLocaleString("en-US")}</p>
            </div>
          ))}
        </div>
        {c.status === "sending" ? (
          <div className="mt-4 h-2 overflow-hidden rounded-full bg-white/6" role="progressbar" aria-valuenow={progress(c)} aria-valuemin={0} aria-valuemax={100} aria-label="Sending progress">
            <div className="h-full rounded-full bg-mv-crimson transition-[width]" style={{ width: `${progress(c)}%` }} />
          </div>
        ) : null}
      </Card>

      <div className="flex flex-col gap-5 2xl:flex-row 2xl:items-start">
        <Card className="min-w-0 py-2 2xl:flex-[1_1_0]">
          <div className="flex flex-wrap items-center justify-between gap-2 px-5 pb-2 pt-3">
            <CardTitle>Recipients</CardTitle>
            <div className="flex gap-1">
              {(["", "sent", "failed", "skipped"] as const).map((s) => (
                <button key={s || "all"} type="button" aria-pressed={filter === s} onClick={() => setFilter(s)} className={cn("rounded-lg px-2.5 py-1.5 text-xs font-semibold", filter === s ? "bg-mv-crimson text-white" : "bg-white/4 text-mv-text-2")}>
                  {s ? s[0].toUpperCase() + s.slice(1) : "All"}
                </button>
              ))}
            </div>
          </div>
          {deliveries.results.length === 0 ? (
            <p className="px-5 py-6 text-sm text-mv-muted">{c.status === "draft" || c.status === "scheduled" ? "Nothing sent yet." : "No recipients match."}</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px] border-collapse text-sm">
                <thead>
                  <tr className="text-left text-[11px] uppercase tracking-[0.12em] text-mv-dim">
                    <th className="px-5 py-2.5 font-medium">Name</th>
                    <th className="px-2.5 py-2.5 font-medium">Email</th>
                    <th className="px-5 py-2.5 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {deliveries.results.map((d) => (
                    <tr key={d.id} className="border-t border-white/5">
                      <td className="px-5 py-2.5">{d.userId ? <Link href={`/admin/users/${d.userId}`} className="hover:underline">{d.name}</Link> : d.name}</td>
                      <td className="px-2.5 py-2.5 text-mv-muted">{d.to}</td>
                      <td className="px-5 py-2.5">
                        <StatusPill tone={d.status === "sent" ? "success" : d.status === "failed" ? "danger" : "neutral"}>{d.status[0].toUpperCase() + d.status.slice(1)}</StatusPill>
                        {d.error ? <span className="block text-xs text-mv-dim">{d.error}</span> : null}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {deliveries.status === "CanLoadMore" ? (
            <div className="px-5 py-3">
              <Button variant="ghost" size="sm" onClick={() => deliveries.loadMore(50)}>
                Load more
              </Button>
            </div>
          ) : null}
        </Card>
        <PreviewPane
          content={{ subject: c.subject, preheader: c.preheader, bodyJson: (c.bodyJson as DocJson) ?? null, ctaLabel: c.ctaLabel, ctaUrl: c.ctaUrl, audience: c.audience as Parameters<typeof PreviewPane>[0]["content"]["audience"] }}
        />
      </div>

      <ConfirmDialog
        open={confirmCancel}
        onOpenChange={setConfirmCancel}
        title="Cancel this email?"
        confirmLabel="Cancel email"
        tone="danger"
        loading={busy}
        onConfirm={() => act(async () => {
          await cancel({ campaignId: c.id as Id<"emailCampaigns"> });
          setConfirmCancel(false);
        }, "Email cancelled")}
      >
        <p>It won&apos;t be sent. You can duplicate it later to send a copy.</p>
      </ConfirmDialog>
    </div>
  );
}
