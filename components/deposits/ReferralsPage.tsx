"use client";

import { useQuery } from "convex/react";
import { format } from "date-fns";
import { Share2, Users } from "lucide-react";
import { CopyButton } from "@/components/data/display";
import { Card, CardTitle, EmptyState, SkeletonBlock, StatusPill } from "@/components/dashboard/primitives";
import { Button } from "@/components/ui/button";
import { api } from "@/convex/_generated/api";
import { formatBps, formatUsd } from "@/lib/format";

// docs/05 §13 + Referrals.dc.html. Names masked to "First name + initial" (spec over design).
const STATUS = {
  rewarded: { label: "Rewarded", tone: "success" },
  deposited: { label: "Deposited", tone: "info" },
  deposit_pending: { label: "Deposit pending", tone: "pending" },
  awaiting_deposit: { label: "Awaiting deposit", tone: "neutral" },
} as const;

export function ReferralsPage({ siteUrl }: { siteUrl: string }) {
  const data = useQuery(api.referrals.mine);
  if (data === undefined) return <SkeletonBlock className="h-[640px]" />;
  const link = `${siteUrl.replace(/\/$/, "")}/r/${data.code}`;
  const display = link.replace(/^https?:\/\//, "");
  const pct = formatBps(data.percentBps);
  const message = `Join me on Meriverge and start investing: ${link}`;

  return (
    <div className="flex flex-col gap-5">
      <Card className="relative flex flex-col gap-7 overflow-hidden border-mv-crimson/35 bg-[linear-gradient(135deg,#2A0A10_0%,#140A0E_55%,#0E1118_100%)] p-6 sm:p-9 lg:flex-row lg:items-center">
        <svg viewBox="0 0 300 200" className="pointer-events-none absolute -right-5 -top-2.5 w-[380px] opacity-35" aria-hidden="true">
          <g fill="none" stroke="#FF4D5E" strokeWidth="1.2">
            <path d="M0 30 C120 30 130 110 170 110" />
            <path d="M0 110 H170" />
            <path d="M0 190 C120 190 130 110 170 110" />
            <path d="M170 110 C220 110 230 30 300 20" strokeWidth="2.4" />
          </g>
          <circle cx="170" cy="110" r="6" fill="#FF4D5E" />
        </svg>
        <div className="relative lg:flex-[1_1_380px]">
          <p className="eyebrow text-mv-rose">Referral programme</p>
          <h2 className="mt-2.5 font-display text-[clamp(26px,3vw,40px)] leading-[1.08] tracking-[-0.03em]">
            Earn <span className="text-mv-ember">{pct}</span> of every friend&apos;s first deposit.
          </h2>
          <p className="mt-3 max-w-[480px] text-[15px] leading-relaxed text-[#D9B8BC]">
            Your reward is credited to your available balance as soon as their first deposit is approved.
          </p>
        </div>
        <div className="relative flex flex-col gap-3 lg:flex-[1_1_340px]">
          <div>
            <p className="mb-1.5 text-xs text-[#D9B8BC]">Your link</p>
            <div className="flex gap-2">
              <code className="min-w-0 flex-1 truncate rounded-xl border border-white/10 bg-black/35 px-3.5 py-3.5 font-mono text-sm">{display}</code>
              <CopyButton value={link} label="Copy referral link" toastText="Referral link copied" className="h-auto w-12 border-0 bg-mv-crimson hover:bg-mv-crimson/90" />
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <span className="flex flex-1 items-center gap-1.5 rounded-xl bg-black/25 px-3 py-3 text-[13px]">
              <span className="text-[#D9B8BC]">Code</span>
              <b className="font-mono">{data.code}</b>
            </span>
            <Button asChild variant="ghost" className="bg-white/6">
              <a href={`https://wa.me/?text=${encodeURIComponent(message)}`} target="_blank" rel="noopener noreferrer">
                WhatsApp
              </a>
            </Button>
            <Button asChild variant="ghost" className="bg-white/6">
              <a href={`https://x.com/intent/post?text=${encodeURIComponent(message)}`} target="_blank" rel="noopener noreferrer">
                X
              </a>
            </Button>
            <Button
              variant="ghost"
              className="bg-white/6 md:hidden"
              aria-label="Share"
              onClick={() => void navigator.share?.({ title: "Meriverge", text: message, url: link }).catch(() => undefined)}
            >
              <Share2 aria-hidden="true" />
            </Button>
          </div>
        </div>
      </Card>

      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        {[
          ["People invited", String(data.stats.invited)],
          ["First deposits made", String(data.stats.firstDeposits)],
          ["Rewards earned", formatUsd(data.stats.rewardsCents)],
          ["Awaiting deposit", String(data.stats.awaiting)],
        ].map(([l, val]) => (
          <Card key={l} className="p-5">
            <p className="text-[13px] text-mv-muted">{l}</p>
            <p className="mt-2 font-display text-[26px] font-semibold tabular">{val}</p>
          </Card>
        ))}
      </div>

      <div className="flex flex-col items-start gap-5 lg:flex-row">
        <Card className="w-full min-w-0 pb-2 pt-[22px] lg:flex-[2_1_520px]" aria-label="People you referred">
          <CardTitle className="px-[22px]">People you referred</CardTitle>
          {data.people.length === 0 ? (
            <EmptyState icon={Users} title="No referrals yet" body="Share your link — when someone signs up with it, they'll appear here." />
          ) : (
            <>
              <ul className="mt-3 md:hidden">
                {data.people.map((p, i) => (
                  <li key={i} className="flex items-center gap-3 border-t border-white/5 px-[22px] py-3.5">
                    <span className="grid size-[34px] shrink-0 place-items-center rounded-full bg-mv-surface-3 text-xs font-bold text-mv-rose">{p.initials}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-semibold">{p.name}</span>
                      <span className="text-xs text-mv-dim">Joined {format(p.joinedAt, "d MMM yyyy")}</span>
                    </span>
                    <span className="text-right">
                      <StatusPill tone={STATUS[p.status].tone}>{STATUS[p.status].label}</StatusPill>
                      {p.rewardCents ? <span className="mt-1 block font-mono text-sm text-mv-signal">+{formatUsd(p.rewardCents)}</span> : null}
                    </span>
                  </li>
                ))}
              </ul>
              <div className="mt-3 hidden overflow-x-auto md:block">
                <table className="w-full min-w-[520px] border-collapse text-sm">
                  <thead>
                    <tr className="text-left text-xs uppercase tracking-[0.1em] text-mv-dim">
                      <th className="px-[22px] py-2.5 font-medium">Person</th>
                      <th className="px-2.5 py-2.5 font-medium">Joined</th>
                      <th className="px-2.5 py-2.5 font-medium">Status</th>
                      <th className="px-[22px] py-2.5 text-right font-medium">Your reward</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.people.map((p, i) => (
                      <tr key={i} className="border-t border-white/5">
                        <td className="px-[22px] py-3.5">
                          <span className="flex items-center gap-2.5">
                            <span className="grid size-[34px] place-items-center rounded-full bg-mv-surface-3 text-xs font-bold text-mv-rose">{p.initials}</span>
                            <span className="font-semibold">{p.name}</span>
                          </span>
                        </td>
                        <td className="px-2.5 py-3.5 text-[13px] text-mv-muted">{format(p.joinedAt, "d MMM yyyy")}</td>
                        <td className="px-2.5 py-3.5">
                          <StatusPill tone={STATUS[p.status].tone}>{STATUS[p.status].label}</StatusPill>
                        </td>
                        <td className={`px-[22px] py-3.5 text-right font-mono ${p.rewardCents ? "text-mv-signal" : "text-mv-dim"}`}>
                          {p.rewardCents ? `+${formatUsd(p.rewardCents)}` : "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </Card>
        <Card className="w-full min-w-0 p-6 lg:flex-[1_1_300px]" aria-label="How it works">
          <CardTitle>How it works</CardTitle>
          <ol className="mt-[18px] flex flex-col gap-4">
            {[
              "Share your link or code with friends and family.",
              "They sign up, get verified and make their first deposit.",
              "Once an admin approves that deposit, your reward is credited automatically.",
            ].map((t, i) => (
              <li key={t} className="flex gap-3.5">
                <span className="grid size-[30px] shrink-0 place-items-center rounded-full bg-mv-crimson/14 text-[13px] font-bold text-mv-rose">{i + 1}</span>
                <span className="text-sm leading-relaxed text-mv-text-2">{t}</span>
              </li>
            ))}
          </ol>
        </Card>
      </div>
    </div>
  );
}
