"use client";

import { useMutation, useQuery } from "convex/react";
import { format } from "date-fns";
import { AlertCircle, Lock } from "lucide-react";
import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Card, SkeletonBlock, StatusPill } from "@/components/dashboard/primitives";
import { CheckboxField, FieldError, FieldLabel, SelectInput, TextInput } from "@/components/forms/fields";
import { FileDrop } from "@/components/forms/FileDrop";
import { Button } from "@/components/ui/button";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { ADDRESS_DOC_LABEL, ID_DOC_LABEL } from "@/convex/lib/labels";
import { toastError } from "@/lib/errors";
import { cn } from "@/lib/utils";

// docs/05 §1 + docs/design/Kyc.dc.html. States: form (not_submitted / rejected), pending, approved → gate redirects.

type IdType = keyof typeof ID_DOC_LABEL;
type AddressType = keyof typeof ADDRESS_DOC_LABEL;
const TIPS = ["All four corners visible", "No glare, blur or fingers", "Text clearly readable", "Name matches your account"];

function Stepper({ pending }: { pending: boolean }) {
  const steps: Array<[string, "done" | "now" | "todo"]> = [
    ["Account created", "done"],
    ["Email verified", "done"],
    ["Identity documents", pending ? "done" : "now"],
    ["Admin approval", pending ? "now" : "todo"],
  ];
  return (
    <ol className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 xl:grid-cols-4" aria-label="Verification progress">
      {steps.map(([label, s], i) => (
        <li
          key={label}
          aria-current={s === "now" ? "step" : undefined}
          className={cn(
            "flex items-center gap-3 rounded-[14px] border px-4 py-3.5",
            s === "now" ? "border-mv-crimson/50 bg-mv-crimson/10" : "border-mv-line bg-mv-surface",
          )}
        >
          <span
            className={cn(
              "grid size-[30px] shrink-0 place-items-center rounded-full text-[13px] font-bold",
              s === "done" ? "bg-mv-signal text-[#04140D]" : s === "now" ? "bg-mv-crimson text-white" : "bg-white/8 text-white",
            )}
          >
            {s === "done" ? "✓" : i + 1}
            <span className="sr-only">{s === "done" ? " (done)" : s === "now" ? " (current)" : ""}</span>
          </span>
          <span className={cn("text-sm font-semibold", s === "todo" ? "text-mv-dim" : "text-mv-text")}>{label}</span>
        </li>
      ))}
    </ol>
  );
}

function Aside() {
  return (
    <aside className="flex min-w-0 flex-col gap-4 lg:flex-[1_1_280px]">
      <Card className="p-6">
        <p className="font-display text-base font-semibold">Photo checklist</p>
        <ul className="mt-3.5 flex flex-col gap-3 text-sm text-mv-text-2">
          {TIPS.map((t) => (
            <li key={t} className="flex gap-2.5">
              <span className="text-mv-signal" aria-hidden="true">
                ✓
              </span>
              {t}
            </li>
          ))}
        </ul>
      </Card>
      <Card className="bg-[linear-gradient(150deg,#141822,#0E1118)] p-6">
        <p className="flex items-center gap-3 font-display font-semibold">
          <Lock className="size-[22px] text-mv-blue" strokeWidth={1.8} aria-hidden="true" /> Why we ask
        </p>
        <p className="mt-2.5 text-[13px] leading-relaxed text-mv-muted">
          Verification protects your account and keeps Meriverge compliant. Your documents are stored privately and only
          seen by our compliance team.
        </p>
      </Card>
    </aside>
  );
}

function KycForm({ defaults }: { defaults?: { idDocType: IdType; idDocNumber: string; addressDocType: AddressType } }) {
  const submit = useMutation(api.kyc.submit);
  const [idType, setIdType] = useState<IdType>(defaults?.idDocType ?? "national_id");
  const [idNumber, setIdNumber] = useState(defaults?.idDocNumber ?? "");
  const [addressType, setAddressType] = useState<AddressType>(defaults?.addressDocType ?? "utility_bill");
  const [front, setFront] = useState<Id<"_storage"> | null>(null);
  const [back, setBack] = useState<Id<"_storage"> | null>(null);
  const [address, setAddress] = useState<Id<"_storage"> | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const passport = idType === "passport";

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const next: Record<string, string> = {};
    if (!/^[A-Za-z0-9][A-Za-z0-9 -]{3,29}$/.test(idNumber.trim())) next.idNumber = "Enter the document number as shown on your ID.";
    if (!front) next.front = "Upload the front of your ID.";
    if (!passport && !back) next.back = "Upload the back of your ID.";
    if (!address) next.address = "Upload your proof of address.";
    if (!confirmed) next.confirmed = "Please confirm these documents are genuine and belong to you.";
    setErrors(next);
    if (Object.keys(next).length) return;
    setLoading(true);
    try {
      await submit({
        idDocType: idType,
        idDocNumber: idNumber,
        idFrontId: front!,
        idBackId: passport ? (back ?? undefined) : back!,
        addressDocType: addressType,
        addressDocId: address!,
        confirmed,
      });
      toast.success("Documents submitted. We'll email you once they're reviewed.");
    } catch (err) {
      toastError(err);
      setLoading(false);
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate className="flex min-w-0 flex-col gap-7 rounded-[20px] border border-mv-line bg-mv-surface p-5 sm:p-7 lg:flex-[2_1_520px]">
      <fieldset>
        <legend className="font-display text-[19px] font-semibold">1 · Proof of identity</legend>
        <p className="mt-1.5 text-sm text-mv-muted">A valid, government-issued photo ID.{passport ? "" : " Both sides."}</p>
        <div className="mt-4 grid grid-cols-1 gap-3.5 md:grid-cols-2">
          <div className="min-w-0">
            <FieldLabel htmlFor="idType">Document type</FieldLabel>
            <SelectInput
              id="idType"
              value={idType}
              onChange={(e) => {
                const v = e.target.value as IdType;
                setIdType(v);
                if (v === "passport") setBack(null);
              }}
              className="bg-mv-ink-2"
            >
              {(Object.keys(ID_DOC_LABEL) as IdType[]).map((k) => (
                <option key={k} value={k}>
                  {ID_DOC_LABEL[k]}
                </option>
              ))}
            </SelectInput>
          </div>
          <div className="min-w-0">
            <FieldLabel htmlFor="idNumber">Document number</FieldLabel>
            <TextInput
              id="idNumber"
              value={idNumber}
              onChange={(e) => setIdNumber(e.target.value)}
              placeholder="e.g. A12345678"
              autoComplete="off"
              className="bg-mv-ink-2 font-mono uppercase placeholder:normal-case"
              invalid={!!errors.idNumber}
              aria-describedby={errors.idNumber ? "idNumber-error" : undefined}
            />
            <FieldError id="idNumber-error" message={errors.idNumber} />
          </div>
        </div>
        <div className="mt-4 grid grid-cols-1 gap-3.5 md:grid-cols-2">
          <div>
            <FileDrop label={passport ? "Photo page" : "Front of ID"} purpose="kyc" value={front} onChange={setFront} invalid={!!errors.front} describedBy={errors.front ? "front-error" : undefined} />
            <FieldError id="front-error" message={errors.front} />
          </div>
          {passport ? null : (
            <div>
              <FileDrop label="Back of ID" purpose="kyc" value={back} onChange={setBack} invalid={!!errors.back} describedBy={errors.back ? "back-error" : undefined} />
              <FieldError id="back-error" message={errors.back} />
            </div>
          )}
        </div>
      </fieldset>

      <fieldset>
        <legend className="font-display text-[19px] font-semibold">2 · Proof of address</legend>
        <p className="mt-1.5 text-sm text-mv-muted">Dated within the last 3 months and showing your full name and address.</p>
        <div className="mt-4">
          <FieldLabel htmlFor="addressType">Document type</FieldLabel>
          <SelectInput id="addressType" value={addressType} onChange={(e) => setAddressType(e.target.value as AddressType)} className="bg-mv-ink-2">
            {(Object.keys(ADDRESS_DOC_LABEL) as AddressType[]).map((k) => (
              <option key={k} value={k}>
                {ADDRESS_DOC_LABEL[k]}
              </option>
            ))}
          </SelectInput>
        </div>
        <div className="mt-3.5">
          <FileDrop label="Upload proof of address" variant="row" purpose="kyc" value={address} onChange={setAddress} invalid={!!errors.address} describedBy={errors.address ? "address-error" : undefined} />
          <FieldError id="address-error" message={errors.address} />
        </div>
      </fieldset>

      <div>
        <CheckboxField
          id="kycConfirm"
          checked={confirmed}
          onChange={(e) => setConfirmed(e.target.checked)}
          label="I confirm these documents are genuine and belong to me."
          aria-describedby={errors.confirmed ? "confirm-error" : undefined}
        />
        <FieldError id="confirm-error" message={errors.confirmed} />
      </div>

      {/* Sticky on mobile (docs/08 §8) */}
      <div className="sticky bottom-[calc(96px+env(safe-area-inset-bottom))] z-10 -mx-5 -mb-5 border-t border-white/6 bg-mv-surface/95 px-5 py-4 backdrop-blur sm:-mx-7 sm:px-7 lg:static lg:m-0 lg:border-0 lg:bg-transparent lg:p-0 lg:backdrop-blur-none">
        <Button type="submit" size="lg" loading={loading} className="w-full lg:w-auto">
          Submit for review
        </Button>
      </div>
    </form>
  );
}

export function KycPage() {
  const data = useQuery(api.kyc.mine);

  // Approved users are moved to the dashboard by the gate; nothing to render here.
  if (data === undefined) {
    return (
      <div className="flex flex-col gap-5">
        <SkeletonBlock className="h-16" />
        <SkeletonBlock className="h-[520px]" />
      </div>
    );
  }
  const pending = data.kycStatus === "pending";
  const rejected = data.kycStatus === "rejected" && data.latest?.status === "rejected";

  return (
    <div className="flex max-w-[1120px] flex-col gap-5">
      <Stepper pending={pending} />

      {pending && data.latest ? (
        <Card className="px-6 py-12 text-center sm:px-12">
          <div className="mx-auto size-[84px] animate-spin rounded-full border-[3px] border-mv-gold/20 border-t-mv-gold [animation-duration:1.4s]" aria-hidden="true" />
          <h2 className="mt-7 font-display text-[24px] tracking-[-0.02em] sm:text-[28px]">Documents under review</h2>
          <p className="mx-auto mt-3 max-w-[520px] leading-relaxed text-mv-text-3">
            We received your ID and proof of address on {format(data.latest.submittedAt, "d MMM, HH:mm")}. Our team is reviewing them now.
            We&apos;ll email you the moment your account is approved.
          </p>
          <StatusPill tone="pending" className="mt-6 px-4 py-2.5 text-[13px]">
            Status · Pending review
          </StatusPill>
          <p className="mt-6 text-sm text-mv-muted">
            Questions?{" "}
            <Link href="/dashboard/support/new?category=verification" className="font-semibold text-mv-rose hover:underline">
              Contact support
            </Link>
          </p>
        </Card>
      ) : null}

      {rejected ? (
        <Card role="alert" className="flex items-start gap-4 border-mv-danger/40 bg-mv-ember/6 px-5 py-5 sm:px-7">
          <AlertCircle className="mt-0.5 size-[26px] shrink-0 text-mv-danger" aria-hidden="true" />
          <div>
            <p className="font-display text-[17px] font-semibold">Your verification needs another look</p>
            <p className="mt-1.5 text-sm leading-relaxed text-[#E3B5BA]">
              <b>Reason from our team:</b> {data.latest?.rejectionReason}
            </p>
          </div>
        </Card>
      ) : null}

      {!pending ? (
        <div className="flex flex-col items-start gap-5 lg:flex-row">
          <KycForm
            defaults={
              rejected && data.latest
                ? { idDocType: data.latest.idDocType, idDocNumber: data.latest.idDocNumber, addressDocType: data.latest.addressDocType }
                : undefined
            }
          />
          <Aside />
        </div>
      ) : null}
    </div>
  );
}

/** Shown on /dashboard after approval (?verified=1): one-time toast + subtle check (docs/05 §1). */
export function VerifiedToast() {
  useEffect(() => {
    const url = new URL(window.location.href);
    if (url.searchParams.get("verified") !== "1") return;
    toast.success("You're verified — your dashboard is unlocked.");
    url.searchParams.delete("verified");
    window.history.replaceState(null, "", url.toString());
  }, []);
  return null;
}
