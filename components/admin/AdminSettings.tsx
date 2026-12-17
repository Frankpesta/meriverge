"use client";

import { useMutation, useQuery } from "convex/react";
import { useId, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { Card, CardTitle, SkeletonBlock } from "@/components/dashboard/primitives";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { api } from "@/convex/_generated/api";
import type { FunctionArgs } from "convex/server";
import { errorInfo } from "@/lib/errors";
import { ConfirmDialog } from "./ConfirmDialog";

// docs/06 §16: one card per section, each with its own Save. Every save is audited with a diff.
type Section = FunctionArgs<typeof api.admin.settings.update>["section"];
type Settings = NonNullable<ReturnType<typeof useSettings>>;
const fld =
  "w-full rounded-[11px] border border-white/12 bg-mv-ink-2 px-3.5 py-3 text-sm text-mv-text placeholder:text-mv-dim focus:border-mv-crimson focus:outline-none";
const lbl = "mb-[7px] block text-[11px] uppercase tracking-[0.12em] text-mv-muted";

function useSettings() {
  return useQuery(api.admin.settings.get, {});
}

export function AdminSettings() {
  const s = useSettings();
  if (s === undefined) return <SkeletonBlock className="h-[720px]" />;
  // Keyed on updatedAt so each card resets to saved values after any save.
  return (
    <div key={s.updatedAt} className="grid max-w-[1100px] grid-cols-1 gap-5 lg:grid-cols-2">
      <ReferralsCard s={s} />
      <SecurityCard s={s} />
      <MaintenanceCard s={s} />
      <DepositsCard s={s} />
      <NotificationsCard s={s} />
      <MarketingCard s={s} />
      <ContactCard s={s} />
      <CompanyCard s={s} />
    </div>
  );
}

function SectionCard({ title, description, children, onSave, dirty, confirm }: { title: string; description: string; children: ReactNode; onSave: () => Section | null; dirty: boolean; confirm?: ReactNode }) {
  const update = useMutation(api.admin.settings.update);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [asking, setAsking] = useState(false);
  async function save() {
    const section = onSave();
    if (!section) return;
    setBusy(true);
    setError(undefined);
    try {
      await update({ section });
      toast.success(`${title} saved`);
      setAsking(false);
    } catch (err) {
      setError(errorInfo(err).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Card role="region" className="flex flex-col p-5 sm:p-6" aria-label={title}>
      <CardTitle>{title}</CardTitle>
      <p className="mt-1 text-[13px] text-mv-muted">{description}</p>
      <div className="mt-4 flex flex-1 flex-col gap-3.5">{children}</div>
      {error ? (
        <p role="alert" className="mt-3 text-[13px] text-mv-danger">
          {error}
        </p>
      ) : null}
      <div className="mt-4">
        <Button size="sm" disabled={!dirty} loading={busy && !confirm} onClick={() => (confirm ? setAsking(true) : save())}>
          Save
        </Button>
      </div>
      {confirm ? (
        <ConfirmDialog open={asking} onOpenChange={setAsking} title={`Save ${title.toLowerCase()}?`} confirmLabel="Save" tone="danger" loading={busy} onConfirm={save}>
          {confirm}
        </ConfirmDialog>
      ) : null}
    </Card>
  );
}

function Toggle({ label, hint, checked, onChange }: { label: string; hint?: string; checked: boolean; onChange: (v: boolean) => void }) {
  const id = useId();
  return (
    <div className="flex items-start justify-between gap-4">
      <label htmlFor={id} className="text-sm">
        {label}
        {hint ? <span className="mt-0.5 block text-xs text-mv-dim">{hint}</span> : null}
      </label>
      <Switch id={id} checked={checked} onCheckedChange={onChange} />
    </div>
  );
}

function Field({ label, value, onChange, type = "text", placeholder, inputMode }: { label: string; value: string; onChange: (v: string) => void; type?: string; placeholder?: string; inputMode?: "decimal" | "numeric" | "email" }) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className={lbl}>
        {label}
      </label>
      <input id={id} type={type} inputMode={inputMode} className={fld} value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
    </div>
  );
}

/** "5" / "5.25" % → bps; null when not a valid 0–50 % value with ≤ 2 decimals. */
function pctToBps(text: string): number | null {
  if (!/^\d{1,2}(\.\d{1,2})?$/.test(text.trim())) return null;
  const bps = Math.round(Number(text) * 100);
  return bps >= 0 && bps <= 5000 ? bps : null;
}

function ReferralsCard({ s }: { s: Settings }) {
  const [pct, setPct] = useState(String(s.referralBps / 100));
  const [err, setErr] = useState<string>();
  return (
    <SectionCard
      title="Referrals"
      description="Reward paid to the referrer on a friend's first approved deposit."
      dirty={pctToBps(pct) !== s.referralBps}
      onSave={() => {
        const bps = pctToBps(pct);
        if (bps === null) {
          setErr("Enter a percentage between 0 and 50, up to 2 decimals.");
          return null;
        }
        setErr(undefined);
        return { kind: "referrals", referralBps: bps };
      }}
    >
      <Field label="Referral reward (%)" value={pct} onChange={setPct} inputMode="decimal" />
      {err ? <p className="text-[13px] text-mv-danger">{err}</p> : null}
    </SectionCard>
  );
}

function SecurityCard({ s }: { s: Settings }) {
  const [on, setOn] = useState(s.requireTwoFactorForWithdrawals);
  return (
    <SectionCard title="Security" description="Applies to every user." dirty={on !== s.requireTwoFactorForWithdrawals} onSave={() => ({ kind: "security", requireTwoFactorForWithdrawals: on })}>
      <Toggle label="Require 2FA for withdrawals" hint="Users without 2FA will be asked to set it up before withdrawing." checked={on} onChange={setOn} />
    </SectionCard>
  );
}

function MaintenanceCard({ s }: { s: Settings }) {
  const id = useId();
  const [on, setOn] = useState(s.maintenanceMode);
  const [msg, setMsg] = useState(s.maintenanceMessage);
  return (
    <SectionCard
      title="Maintenance"
      description="Shows a banner and pauses deposits, withdrawals and new investments."
      dirty={on !== s.maintenanceMode || msg !== s.maintenanceMessage}
      onSave={() => ({ kind: "maintenance", maintenanceMode: on, maintenanceMessage: msg })}
      confirm={on !== s.maintenanceMode ? <p>{on ? "Users will immediately be unable to deposit, withdraw or invest." : "Users can deposit, withdraw and invest again."}</p> : undefined}
    >
      <Toggle label="Maintenance mode" checked={on} onChange={setOn} />
      <div>
        <label htmlFor={id} className={lbl}>
          Banner message
        </label>
        <textarea id={id} rows={2} maxLength={280} className={fld} value={msg} onChange={(e) => setMsg(e.target.value)} placeholder="Meriverge is undergoing maintenance…" />
      </div>
    </SectionCard>
  );
}

function DepositsCard({ s }: { s: Settings }) {
  const [hours, setHours] = useState(String(s.depositReviewHours));
  return (
    <SectionCard
      title="Deposits"
      description="Shown to users as “Usually reviewed within X hours”."
      dirty={Number(hours) !== s.depositReviewHours}
      onSave={() => ({ kind: "deposits", depositReviewHours: Number(hours) })}
    >
      <Field label="Review time (hours)" value={hours} onChange={setHours} inputMode="numeric" />
    </SectionCard>
  );
}

function NotificationsCard({ s }: { s: Settings }) {
  const [email, setEmail] = useState(s.adminNotifyEmail);
  return (
    <SectionCard title="Notifications" description="Where new KYC, deposit, withdrawal, ticket and contact alerts are sent." dirty={email !== s.adminNotifyEmail} onSave={() => ({ kind: "notifications", adminNotifyEmail: email })}>
      <Field label="Admin notification email" type="email" value={email} onChange={setEmail} inputMode="email" placeholder="ops@merivergesolutions.com" />
    </SectionCard>
  );
}

function MarketingCard({ s }: { s: Settings }) {
  const [on, setOn] = useState(s.showActivityFeed);
  return (
    <SectionCard title="Marketing" description="Homepage options." dirty={on !== s.showActivityFeed} onSave={() => ({ kind: "marketing", showActivityFeed: on })}>
      <Toggle label="Show live activity feed on the homepage" hint="Off by default." checked={on} onChange={setOn} />
    </SectionCard>
  );
}

function ContactCard({ s }: { s: Settings }) {
  const [c, setC] = useState(s.contact);
  const set = (k: keyof typeof c) => (v: string) => setC({ ...c, [k]: v });
  return (
    <SectionCard title="Contact details" description="Used on the marketing site, footer, Help page and emails." dirty={JSON.stringify(c) !== JSON.stringify(s.contact)} onSave={() => ({ kind: "contact", contact: c })}>
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
        <Field label="Phone" value={c.phone} onChange={set("phone")} />
        <Field label="Email" type="email" value={c.email} onChange={set("email")} />
        <Field label="WhatsApp" value={c.whatsapp} onChange={set("whatsapp")} />
        <Field label="Telegram" value={c.telegram} onChange={set("telegram")} />
      </div>
      <Field label="Office address" value={c.address} onChange={set("address")} />
    </SectionCard>
  );
}

function CompanyCard({ s }: { s: Settings }) {
  const [c, setC] = useState(s.company);
  const set = (k: keyof typeof c) => (v: string) => setC({ ...c, [k]: v });
  return (
    <SectionCard title="Company register" description="Shown on the Legal page and in the footer." dirty={JSON.stringify(c) !== JSON.stringify(s.company)} onSave={() => ({ kind: "company", company: c })}>
      <Field label="Legal name" value={c.legalName} onChange={set("legalName")} />
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
        <Field label="RC number" value={c.rcNumber} onChange={set("rcNumber")} />
        <Field label="Jurisdiction" value={c.jurisdiction} onChange={set("jurisdiction")} />
        <Field label="Incorporated on" type="date" value={c.incorporatedOn} onChange={set("incorporatedOn")} />
        <Field label="Licence number" value={c.licenceNumber} onChange={set("licenceNumber")} />
      </div>
      <Field label="Regulator" value={c.regulator} onChange={set("regulator")} />
    </SectionCard>
  );
}
