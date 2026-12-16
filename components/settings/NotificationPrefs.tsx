"use client";

import { useMutation, useQuery } from "convex/react";
import { Lock } from "lucide-react";
import { toast } from "sonner";
import { Card, SkeletonBlock } from "@/components/dashboard/primitives";
import { Switch } from "@/components/ui/switch";
import { api } from "@/convex/_generated/api";
import { toastError } from "@/lib/errors";

// docs/01 §11: only earnings and announcement emails can be turned off. Account emails are always sent.
const ALWAYS_ON: Array<[string, string]> = [
  ["Deposit updates", "When a deposit is approved or rejected"],
  ["Withdrawal updates", "When a withdrawal is sent, rejected or cancelled"],
  ["Plan maturity", "When a plan ends or auto-reinvests"],
  ["Support replies", "When our team answers a ticket"],
  ["Security & verification", "Sign-in security, 2FA changes and identity checks"],
];

export function NotificationPrefs() {
  const profile = useQuery(api.account.profile);
  const setPrefs = useMutation(api.account.setEmailPrefs).withOptimisticUpdate((store, args) => {
    const current = store.getQuery(api.account.profile, {});
    if (current) store.setQuery(api.account.profile, {}, { ...current, emailPrefs: args });
  });
  if (profile === undefined) return <SkeletonBlock className="h-[420px]" />;
  const prefs = profile.emailPrefs;

  const toggles: Array<{ key: "earnings" | "announcements"; title: string; body: string }> = [
    { key: "earnings", title: "Earnings credited", body: "An email each time a plan pays out" },
    { key: "announcements", title: "News & announcements", body: "Product updates and messages from the Meriverge team" },
  ];

  return (
    <div className="flex flex-col gap-4">
      <Card className="py-2">
        {toggles.map((t, i) => (
          <div key={t.key} className={`flex items-center justify-between gap-5 px-5 py-[18px] sm:px-7 ${i ? "border-t border-white/5" : ""}`}>
            <label htmlFor={`pref-${t.key}`} className="cursor-pointer">
              <span className="block text-[15px] font-semibold">{t.title}</span>
              <span className="mt-0.5 block text-[13px] text-mv-dim">{t.body}</span>
            </label>
            <Switch
              id={`pref-${t.key}`}
              checked={prefs[t.key]}
              onCheckedChange={(checked) =>
                void setPrefs({ ...prefs, [t.key]: checked }).then(() => toast.success("Preferences saved"), toastError)
              }
            />
          </div>
        ))}
      </Card>
      <Card className="py-2">
        <p className="px-5 pb-1 pt-4 text-xs font-semibold uppercase tracking-[0.14em] text-mv-dim sm:px-7">Always sent</p>
        {ALWAYS_ON.map(([title, body]) => (
          <div key={title} className="flex items-center justify-between gap-5 border-t border-white/5 px-5 py-4 first-of-type:border-t-0 sm:px-7">
            <span>
              <span className="block text-[15px] font-semibold">{title}</span>
              <span className="mt-0.5 block text-[13px] text-mv-dim">{body}</span>
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-mv-crimson/16 px-3 py-1.5 text-xs font-semibold text-mv-pill-danger">
              <Lock className="size-3" aria-hidden="true" /> Email · In-app
            </span>
          </div>
        ))}
      </Card>
    </div>
  );
}
