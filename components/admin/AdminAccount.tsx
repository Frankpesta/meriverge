"use client";

import { useQuery } from "convex/react";
import { ShieldAlert } from "lucide-react";
import { Card } from "@/components/dashboard/primitives";
import { ChangePasswordCard } from "@/components/settings/ChangePasswordCard";
import { SessionsCard } from "@/components/settings/SessionsCard";
import { TwoFactorCard } from "@/components/settings/TwoFactorCard";
import { api } from "@/convex/_generated/api";

// docs/06 §17 + §0: admins must enable 2FA; until then every /admin route redirects here.
export function AdminAccount() {
  const me = useQuery(api.users.me);
  return (
    <div className="flex flex-col gap-4">
      {me && !me.twoFactorEnabled ? (
        <Card role="alert" className="flex items-start gap-4 border-mv-gold/40 bg-mv-gold/6 p-5 sm:p-6">
          <ShieldAlert className="mt-0.5 size-6 shrink-0 text-mv-gold" aria-hidden="true" />
          <div>
            <p className="font-display text-[17px] font-semibold">Turn on two-factor authentication to continue</p>
            <p className="mt-1.5 text-sm leading-relaxed text-mv-text-3">
              Admin accounts control customer funds, so the admin area stays locked until 2FA is on. Set it up below — it takes
              about a minute.
            </p>
          </div>
        </Card>
      ) : null}
      {me ? (
        <Card className="p-5 sm:p-7">
          <p className="font-display text-lg font-semibold">
            {me.firstName} {me.lastName}
          </p>
          <p className="mt-1 text-sm text-mv-muted">{me.email}</p>
        </Card>
      ) : null}
      <TwoFactorCard isAdmin />
      <ChangePasswordCard />
      <SessionsCard />
    </div>
  );
}
