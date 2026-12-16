"use client";

import { useMutation, useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Card, SkeletonBlock, StatusPill } from "@/components/dashboard/primitives";
import { FieldError, FieldLabel, SelectInput, TextInput } from "@/components/forms/fields";
import { Button } from "@/components/ui/button";
import { api } from "@/convex/_generated/api";
import { errorInfo } from "@/lib/errors";

type Countries = Array<{ code: string; name: string }>;
type Profile = FunctionReturnType<typeof api.account.profile>;

export function ProfileForm({ countries }: { countries: Countries }) {
  const profile = useQuery(api.account.profile);
  if (profile === undefined) return <SkeletonBlock className="h-[420px]" />;
  // Keyed so the form re-initialises if the identity lock changes underneath it.
  return <ProfileFormInner key={`${profile.publicRef}:${profile.identityLocked}`} profile={profile} countries={countries} />;
}

function ProfileFormInner({ profile, countries }: { profile: Profile; countries: Countries }) {
  const update = useMutation(api.account.updateProfile);
  const [form, setForm] = useState({ firstName: profile.firstName, lastName: profile.lastName, phone: profile.phone, country: profile.country });
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const locked = profile.identityLocked;
  const initials = ((profile.firstName[0] ?? "") + (profile.lastName[0] ?? "")).toUpperCase() || "?";
  const countryName = countries.find((c) => c.code === profile.country)?.name ?? profile.country;

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(undefined);
    try {
      await update(locked ? { phone: form.phone } : form);
      toast.success("Profile saved");
    } catch (err) {
      setError(errorInfo(err).message);
    } finally {
      setBusy(false);
    }
  }

  const field = "bg-mv-ink-2 read-only:text-mv-muted";
  return (
    <Card className="p-5 sm:p-7">
      <form onSubmit={onSubmit} noValidate>
        <div className="flex items-center gap-[18px]">
          <span className="grid size-[72px] shrink-0 place-items-center rounded-full bg-[linear-gradient(135deg,#D7263D,#7A1020)] font-display text-[26px] font-semibold" aria-hidden="true">
            {initials}
          </span>
          <div className="min-w-0">
            <p className="truncate font-display text-xl font-semibold">
              {profile.firstName} {profile.lastName}
            </p>
            <div className="mt-1.5 flex flex-wrap gap-2">
              {profile.kycStatus === "approved" ? (
                <StatusPill tone="success">✓ Identity verified</StatusPill>
              ) : profile.kycStatus === "pending" ? (
                <StatusPill tone="pending">Verification pending</StatusPill>
              ) : (
                <StatusPill tone="neutral">Not verified</StatusPill>
              )}
              <StatusPill tone="neutral" className="font-mono">
                {profile.publicRef}
              </StatusPill>
            </div>
          </div>
        </div>
        <div className="mt-6 grid grid-cols-1 gap-3.5 md:grid-cols-2">
          <div>
            <FieldLabel htmlFor="pf-first">First name</FieldLabel>
            <TextInput id="pf-first" value={form.firstName} readOnly={locked} onChange={(e) => setForm({ ...form, firstName: e.target.value })} className={field} />
          </div>
          <div>
            <FieldLabel htmlFor="pf-last">Last name</FieldLabel>
            <TextInput id="pf-last" value={form.lastName} readOnly={locked} onChange={(e) => setForm({ ...form, lastName: e.target.value })} className={field} />
          </div>
          <div>
            <FieldLabel htmlFor="pf-email">Email</FieldLabel>
            <TextInput id="pf-email" value={profile.email} readOnly className={field} />
          </div>
          <div>
            <FieldLabel htmlFor="pf-phone">Phone</FieldLabel>
            <TextInput id="pf-phone" type="tel" autoComplete="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="bg-mv-ink-2" />
          </div>
          <div>
            <FieldLabel htmlFor="pf-country">Country</FieldLabel>
            {locked ? (
              <TextInput id="pf-country" value={countryName} readOnly className={field} />
            ) : (
              <SelectInput id="pf-country" value={form.country} onChange={(e) => setForm({ ...form, country: e.target.value })} className="bg-mv-ink-2">
                <option value="" disabled>
                  Select…
                </option>
                {countries.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.name}
                  </option>
                ))}
              </SelectInput>
            )}
          </div>
        </div>
        <p className="mt-3.5 text-[13px] text-mv-dim">
          {locked
            ? "Name, email and country are locked once your documents are submitted. Contact support to change them."
            : "To change your email address, contact support."}
        </p>
        <FieldError id="profile-error" message={error} />
        <Button type="submit" className="mt-5" loading={busy}>
          Save changes
        </Button>
      </form>
    </Card>
  );
}
