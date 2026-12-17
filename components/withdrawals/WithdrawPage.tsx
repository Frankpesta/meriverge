"use client";

import { useAction, useQuery } from "convex/react";
import { format } from "date-fns";
import { Lock, ShieldAlert, Wallet } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ConfirmDialog } from "@/components/admin/ConfirmDialog";
import { Card, CardTitle, EmptyState, SkeletonBlock, StatusPill } from "@/components/dashboard/primitives";
import { AddressInput } from "@/components/forms/AddressInput";
import { FieldError, FieldLabel, SelectInput } from "@/components/forms/fields";
import { MoneyInput } from "@/components/forms/MoneyInput";
import { OtpInput } from "@/components/forms/OtpInput";
import { Button } from "@/components/ui/button";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { errorInfo } from "@/lib/errors";
import { isValidAddress } from "@/lib/explorers";
import { formatUsd, maskMiddle } from "@/lib/format";
import { WITHDRAWAL_LABEL, withdrawalTone } from "./status";

// docs/05 §9 + Withdraw.dc.html.

/** First and last 6 characters emphasised so users check them (docs/05 §9). */
export function EmphasisedAddress({ value }: { value: string }) {
  if (value.length <= 12) return <span className="font-mono">{value}</span>;
  return (
    <span className="break-all font-mono">
      <b className="text-mv-text">{value.slice(0, 6)}</b>
      <span className="text-mv-dim">{value.slice(6, -6)}</span>
      <b className="text-mv-text">{value.slice(-6)}</b>
    </span>
  );
}

export function WithdrawPage() {
  const quote = useQuery(api.withdrawals.quote);
  const recent = useQuery(api.withdrawals.recent, { limit: 5 });
  const request = useAction(api.withdrawalsNode.request);
  const router = useRouter();
  const [walletId, setWalletId] = useState<Id<"wallets"> | null>(null);
  const [amount, setAmount] = useState<number | null>(null);
  const [address, setAddress] = useState("");
  const [code, setCode] = useState("");
  const [errors, setErrors] = useState<{ amount?: string; address?: string; code?: string; form?: string }>({});
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);

  if (quote === undefined) return <SkeletonBlock className="h-[640px]" />;
  const w = quote.wallets.find((x) => x.id === walletId) ?? quote.wallets[0];
  const net = w && amount !== null ? amount - w.feeCents : null;
  const amountProblem = !w
    ? null
    : amount === null
      ? "Enter an amount."
      : amount < w.minWithdrawalCents
        ? `The minimum is ${formatUsd(w.minWithdrawalCents)}.`
        : amount <= w.feeCents
          ? "The amount must be more than the fee."
          : amount > quote.withdrawableCents
            ? `You can withdraw up to ${formatUsd(quote.withdrawableCents)}.`
            : null;
  const addressProblem = w && !isValidAddress(w.networkKey, address) ? `Enter a valid ${w.network} address.` : null;
  const codeProblem = quote.requires2fa && code.length !== 6 ? "Enter your 6-digit 2FA code." : null;

  function review() {
    const next = { amount: amountProblem ?? undefined, address: addressProblem ?? undefined, code: codeProblem ?? undefined };
    setErrors(next);
    if (!amountProblem && !addressProblem && !codeProblem) setConfirm(true);
  }

  async function submit() {
    if (!w || amount === null) return;
    setBusy(true);
    try {
      const res = await request({ walletId: w.id, destinationAddress: address, amountCents: amount, totpCode: quote!.requires2fa ? code : undefined });
      router.push(`/dashboard/withdrawals/${res.withdrawalId}?new=1`);
    } catch (err) {
      const info = errorInfo(err);
      setConfirm(false);
      setBusy(false);
      if (info.code === "TWO_FACTOR_INVALID" || info.code === "RATE_LIMITED") {
        setErrors({ code: info.message });
        setCode("");
      } else if (info.code === "INVALID_ADDRESS") setErrors({ address: info.message });
      else if (info.code === "BELOW_MINIMUM" || info.code === "INSUFFICIENT_FUNDS") setErrors({ amount: info.message });
      else setErrors({ form: info.message });
    }
  }

  const stats = (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
      <Card className="border-mv-signal/30 bg-[linear-gradient(150deg,#0F2A20,#0E1118)] p-[22px]">
        <p className="text-[13px] text-[#9DD9BE]">Withdrawable now</p>
        <p className="mt-2 font-display text-[28px] font-semibold tabular sm:text-[30px]">{formatUsd(quote.withdrawableCents)}</p>
        <p className="mt-1.5 text-xs text-[#7FA192]">Available balance + credited earnings</p>
      </Card>
      <Card className="p-[22px]">
        <p className="flex justify-between text-[13px] text-mv-muted">
          Locked principal <Lock className="size-4 text-mv-gold" aria-hidden="true" />
        </p>
        <p className="mt-2 font-display text-[28px] font-semibold tabular sm:text-[30px]">{formatUsd(quote.lockedCents)}</p>
        <p className="mt-1.5 text-xs text-mv-dim">
          Released as each plan matures{quote.nextReleaseAt ? ` · next on ${format(quote.nextReleaseAt, "d MMM")}` : ""}
        </p>
      </Card>
      <Card className="p-[22px]">
        <p className="text-[13px] text-mv-muted">Pending withdrawals</p>
        <p className="mt-2 font-display text-[28px] font-semibold tabular sm:text-[30px]">{formatUsd(quote.pendingCents)}</p>
        <p className="mt-1.5 text-xs text-mv-dim">Reviewed and sent by our team</p>
      </Card>
    </div>
  );

  let form;
  if (quote.twoFactorSetupRequired) {
    form = (
      <Card className="flex flex-col items-start gap-3 p-6 sm:p-7 lg:flex-[2_1_520px]">
        <ShieldAlert className="size-8 text-mv-gold" aria-hidden="true" />
        <CardTitle>Set up 2FA to withdraw</CardTitle>
        <p className="text-sm leading-relaxed text-mv-muted">For your security, withdrawals require two-factor authentication. It takes about a minute with an authenticator app.</p>
        <Button asChild>
          <Link href="/dashboard/settings/security">Set up 2FA</Link>
        </Button>
      </Card>
    );
  } else if (!w) {
    form = (
      <Card className="lg:flex-[2_1_520px]">
        <EmptyState icon={Wallet} title="Withdrawals are temporarily unavailable" body="No withdrawal methods are enabled right now. Please try again later or contact support." />
      </Card>
    );
  } else {
    form = (
      <Card className="flex w-full min-w-0 flex-col gap-[18px] p-5 sm:p-7 lg:flex-[2_1_520px]">
        <form
          noValidate
          className="flex flex-col gap-[18px]"
          onSubmit={(e) => {
            e.preventDefault();
            review();
          }}
          aria-label="New withdrawal"
        >
          <CardTitle className="text-[19px]">New withdrawal</CardTitle>
          <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
            <div className="min-w-0">
              <FieldLabel htmlFor="wd-coin">Coin &amp; network</FieldLabel>
              <SelectInput id="wd-coin" value={w.id} onChange={(e) => { setWalletId(e.target.value as Id<"wallets">); setErrors({}); }} className="bg-mv-ink-2">
                {quote.wallets.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.coin} · {x.network}
                  </option>
                ))}
              </SelectInput>
            </div>
            <div className="min-w-0">
              <div className="flex items-baseline justify-between">
                <FieldLabel htmlFor="wd-amount">Amount (USD)</FieldLabel>
                <button type="button" className="text-xs font-semibold text-mv-rose hover:underline" onClick={() => setAmount(quote.withdrawableCents)}>
                  Max
                </button>
              </div>
              <MoneyInput id="wd-amount" valueCents={amount} onChangeCents={(c) => { setAmount(c); setErrors((x) => ({ ...x, amount: undefined })); }} invalid={!!errors.amount} />
              <FieldError id="wd-amount-error" message={errors.amount} />
            </div>
          </div>
          <div>
            <FieldLabel htmlFor="wd-address">Your wallet address</FieldLabel>
            <AddressInput id="wd-address" helpId="wd-address-help" value={address} onChange={(v) => { setAddress(v); setErrors((x) => ({ ...x, address: undefined })); }} networkKey={w.networkKey} placeholder={`Paste a ${w.network} address you control`} />
            <FieldError id="wd-address-error" message={errors.address} />
          </div>
          <dl className="flex flex-col gap-3 rounded-2xl bg-black/25 p-[18px] text-sm" aria-live="polite">
            <div className="flex justify-between gap-3">
              <dt className="text-mv-muted">Network fee (set by Meriverge)</dt>
              <dd className="font-mono tabular">{formatUsd(w.feeCents)}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-mv-muted">Minimum withdrawal</dt>
              <dd className="font-mono tabular">{formatUsd(w.minWithdrawalCents)}</dd>
            </div>
            <div className="flex justify-between gap-3 border-t border-white/8 pt-3">
              <dt className="font-semibold">You&apos;ll receive</dt>
              <dd className="font-mono font-semibold tabular text-mv-signal">{net !== null && net > 0 ? `≈ ${formatUsd(net)} in ${w.coin}` : "—"}</dd>
            </div>
          </dl>
          {quote.requires2fa ? (
            <div>
              <span className="mb-2 block text-xs uppercase tracking-[0.12em] text-mv-muted">2FA code</span>
              <div className="max-w-sm">
                <OtpInput value={code} onChange={(c) => { setCode(c); setErrors((x) => ({ ...x, code: undefined })); }} invalid={!!errors.code} idPrefix="wd-otp" label="2FA code" />
              </div>
              <FieldError id="wd-code-error" message={errors.code} />
            </div>
          ) : (
            <p className="rounded-xl border border-mv-blue/25 bg-mv-blue/6 px-4 py-3 text-[13px] text-mv-pill-info">
              Tip: <Link href="/dashboard/settings/security" className="font-semibold underline">turn on 2FA</Link> so nobody can withdraw without your phone.
            </p>
          )}
          <FieldError id="wd-form-error" message={errors.form} />
          <div className="flex flex-wrap items-center justify-between gap-3.5">
            <span className="max-w-[360px] text-[13px] leading-normal text-mv-dim">
              Your request goes to <b className="text-mv-pill-pending">Pending</b>. Once an admin sends the funds, you&apos;ll see the transaction hash here and by email.
            </span>
            <Button type="submit" size="lg">
              Request withdrawal
            </Button>
          </div>
        </form>
      </Card>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      {stats}
      <div className="flex flex-col items-start gap-5 lg:flex-row">
        {form}
        <Card className="w-full min-w-0 pb-2.5 pt-6 lg:flex-[1_1_320px]" aria-label="Withdrawal history">
          <CardTitle className="px-6 text-base">Withdrawal history</CardTitle>
          <div className="mt-2.5">
            {recent === undefined ? (
              <SkeletonBlock className="mx-6 h-24" />
            ) : recent.length === 0 ? (
              <p className="border-t border-white/5 px-6 py-5 text-sm text-mv-muted">No withdrawals yet.</p>
            ) : (
              recent.map((h) => (
                <Link key={h.id} href={`/dashboard/withdrawals/${h.id}`} className="block border-t border-white/5 px-6 py-3.5 hover:bg-white/2">
                  <span className="flex justify-between gap-3">
                    <span className="text-sm font-semibold">
                      {h.coin} · {h.network}
                    </span>
                    <span className="font-mono text-sm tabular">{formatUsd(h.amountCents)}</span>
                  </span>
                  <span className="mt-1.5 flex items-center justify-between gap-3">
                    <span className="truncate font-mono text-xs text-mv-dim">
                      {h.payoutTxHash ? `tx ${maskMiddle(h.payoutTxHash, 4)} · ` : h.rejectionReason ? "See reason · " : ""}
                      {format(h.createdAt, "d MMM")}
                    </span>
                    <StatusPill tone={withdrawalTone(h.status)} className="px-2 py-0.5 text-[11px]">
                      {WITHDRAWAL_LABEL[h.status]}
                    </StatusPill>
                  </span>
                </Link>
              ))
            )}
          </div>
        </Card>
      </div>

      {w ? (
        <ConfirmDialog open={confirm} onOpenChange={setConfirm} title={`Withdraw ${formatUsd(amount ?? 0)}?`} confirmLabel="Request withdrawal" loading={busy} onConfirm={() => void submit()}>
          <div className="flex flex-col gap-2">
            <p>
              You&apos;ll receive about <b className="text-mv-signal">{formatUsd(net ?? 0)}</b> in {w.coin} on <b className="text-mv-text">{w.network}</b>, after a {formatUsd(w.feeCents)} fee.
            </p>
            <p>Check the address carefully — crypto sent to the wrong address can&apos;t be recovered:</p>
            <p className="rounded-lg bg-white/4 px-3 py-2 text-[13px]">
              <EmphasisedAddress value={address} />
            </p>
          </div>
        </ConfirmDialog>
      ) : null}
    </div>
  );
}
