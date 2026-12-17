import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/brand/Logo";

export const metadata: Metadata = { title: "Unsubscribe", robots: { index: false, follow: false } };

// docs/09 §5: the email link lands here; unsubscribing needs a button press (link scanners only GET), then the
// /api/unsubscribe route forwards to Convex. Only announcement emails stop — account emails always send.
export default async function Unsubscribe({ searchParams }: PageProps<"/unsubscribe">) {
  const sp = await searchParams;
  const u = typeof sp.u === "string" ? sp.u : "";
  const t = typeof sp.t === "string" ? sp.t : "";
  const status = typeof sp.status === "string" ? sp.status : "";
  return (
    <main className="grid min-h-dvh place-items-center bg-mv-ink px-5 py-12 text-mv-text">
      <div className="w-full max-w-[460px] rounded-[22px] border border-white/7 bg-mv-surface p-7 sm:p-9">
        <Logo size={28} />
        {status === "done" ? (
          <>
            <h1 className="mt-7 font-display text-2xl font-semibold">You&apos;re unsubscribed</h1>
            <p className="mt-3 text-sm leading-relaxed text-mv-text-3">
              You won&apos;t get announcement emails any more. We&apos;ll still email you about your account, deposits, withdrawals and security. You can turn announcements back on in Settings → Notifications.
            </p>
          </>
        ) : status === "invalid" || !u || !t ? (
          <>
            <h1 className="mt-7 font-display text-2xl font-semibold">This link didn&apos;t work</h1>
            <p className="mt-3 text-sm leading-relaxed text-mv-text-3">It may be incomplete. Sign in and change your email preferences in Settings → Notifications instead.</p>
          </>
        ) : (
          <>
            <h1 className="mt-7 font-display text-2xl font-semibold">Unsubscribe from announcements?</h1>
            <p className="mt-3 text-sm leading-relaxed text-mv-text-3">You&apos;ll stop receiving news and product announcements. Account and security emails will still arrive.</p>
            <form method="post" action="/api/unsubscribe" className="mt-6">
              <input type="hidden" name="u" value={u} />
              <input type="hidden" name="t" value={t} />
              <input type="hidden" name="source" value="page" />
              <button type="submit" className="inline-flex min-h-11 items-center justify-center rounded-xl bg-mv-crimson px-5 text-[15px] font-semibold text-white">
                Unsubscribe
              </button>
            </form>
          </>
        )}
        <Link href="/dashboard/settings/notifications" className="mt-6 inline-block text-sm font-semibold text-mv-rose hover:underline">
          Manage email preferences
        </Link>
      </div>
    </main>
  );
}
