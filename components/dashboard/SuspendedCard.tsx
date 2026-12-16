"use client";

import { useQuery } from "convex/react";
import { ShieldOff } from "lucide-react";
import Link from "next/link";
import { Logo } from "@/components/brand/Logo";
import { SignOutButton } from "@/components/gates/SignOutButton";
import { Button } from "@/components/ui/button";
import { api } from "@/convex/_generated/api";
import { Card } from "./primitives";

// docs/05 §19: full-page card, reason only if the admin chose to show it, support + sign out. No sidebar.
export function SuspendedCard() {
  const me = useQuery(api.users.me);
  return (
    <main className="grid min-h-dvh place-items-center bg-mv-ink px-5 py-10">
      <div className="w-full max-w-lg">
        <Logo size={32} className="mb-8" />
        <Card className="p-7 sm:p-9">
          <span className="grid size-14 place-items-center rounded-2xl bg-mv-danger/12 text-mv-danger">
            <ShieldOff className="size-6" aria-hidden="true" />
          </span>
          <h1 className="mt-5 font-display text-[26px] font-semibold tracking-[-0.03em]">Your account is suspended</h1>
          <p className="mt-3 leading-relaxed text-mv-text-3">
            You can&apos;t make deposits, withdrawals or investments while your account is suspended. Our support team can tell you
            more and help resolve it.
          </p>
          {me?.suspendedReason ? (
            <p className="mt-4 rounded-xl border border-white/8 bg-mv-ink-2 px-4 py-3 text-sm text-mv-text-2">
              <b>Reason:</b> {me.suspendedReason}
            </p>
          ) : null}
          <div className="mt-7 flex flex-wrap gap-3">
            <Button asChild>
              <Link href="/dashboard/support/new?category=account">Contact support</Link>
            </Button>
            <SignOutButton />
          </div>
        </Card>
      </div>
    </main>
  );
}
