"use client";

import { useMutation, useQuery } from "convex/react";
import { format } from "date-fns";
import { ChevronLeft, TriangleAlert, Wallet } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import QRCode from "qrcode";
import { useEffect, useState } from "react";
import { CoinBadge } from "@/components/brand/CoinBadge";
import { CopyButton, DEPOSIT_LABEL, depositTone } from "@/components/data/display";
import { Card, CardTitle, EmptyState, SkeletonBlock, StatusPill } from "@/components/dashboard/primitives";
import { FieldError, FieldLabel, TextInput } from "@/components/forms/fields";
import { FileDrop } from "@/components/forms/FileDrop";
import { MoneyInput } from "@/components/forms/MoneyInput";
import { Button } from "@/components/ui/button";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { useMarket } from "@/hooks/useMarket";
import { errorInfo } from "@/lib/errors";
import { isValidTxHash } from "@/lib/explorers";
import { formatUsd } from "@/lib/format";
import { cn } from "@/lib/utils";

// docs/05 §7 + Deposit.dc.html (desktop: four cards + aside) + MobileDeposit.dc.html (< 1024: 4-step wizard).

type Wallet = { id: Id<"wallets">; coin: string; network: string; networkKey: string; address: string; minDepositCents: number };
const STABLE = new Set(["USDT", "USDC"]);

function StepHeading({ n, children }: { n: number; children: string }) {
  return (
    <div className="flex items-center gap-3">
      <span className="grid size-[26px] shrink-0 place-items-center rounded-full bg-mv-crimson text-xs font-bold text-white">{n}</span>
      <h2 className="m-0 font-display text-lg font-semibold">{children}</h2>
    </div>
  );
}

function useQr(value: string | undefined) {
  const [qr, setQr] = useState<{ value: string; url: string } | null>(null);
  useEffect(() => {
    if (!value) return;
    let alive = true;
    void QRCode.toDataURL(value, { margin: 1, width: 312, color: { dark: "#07080C", light: "#FFFFFF" } }).then((url) => alive && setQr({ value, url }));
    return () => {
      alive = false;
    };
  }, [value]);
  return qr !== null && qr.value === value ? qr.url : null;
}

export function DepositFlow() {
  const wallets = useQuery(api.wallets.listActive);
  const recent = useQuery(api.deposits.recent, { limit: 5 });
  const create = useMutation(api.deposits.create);
  const market = useMarket();
  const router = useRouter();

  const [walletId, setWalletId] = useState<Id<"wallets"> | null>(null);
  const [amount, setAmount] = useState<number | null>(null);
  const [txHash, setTxHash] = useState("");
  const [screenshot, setScreenshot] = useState<Id<"_storage"> | null>(null);
  const [step, setStep] = useState(1); // mobile wizard only
  const [errors, setErrors] = useState<{ amount?: string; hash?: string; form?: string }>({});
  const [busy, setBusy] = useState(false);

  const wallet: Wallet | undefined = wallets?.find((w) => w.id === walletId) ?? wallets?.[0];
  const qr = useQr(wallet?.address);

  if (wallets === undefined) return <SkeletonBlock className="h-[720px]" />;
  if (wallets.length === 0) {
    return (
      <Card>
        <EmptyState icon={Wallet} title="Deposits are temporarily unavailable" body="No deposit wallets are active right now. Please check back soon or contact support." action={<Button asChild variant="secondary"><Link href="/dashboard/support/new?category=deposits">Contact support</Link></Button>} />
      </Card>
    );
  }
  const w = wallet!;
  const price = STABLE.has(w.coin) ? 1 : market?.prices[w.coin]?.usd;
  const approx = amount && price ? amount / 100 / price : null;
  const approxText = approx === null ? "—" : `${approx.toLocaleString("en-US", { maximumFractionDigits: price && price > 1000 ? 6 : price && price > 1 ? 4 : 2 })} ${w.coin}`;

  const amountProblem = amount === null ? "Enter the amount in USD." : amount < w.minDepositCents ? `The minimum is ${formatUsd(w.minDepositCents)}.` : null;
  const hashProblem = !txHash.trim() ? "Paste the transaction hash from your wallet or exchange." : !isValidTxHash(w.networkKey, txHash) ? `That doesn't look like a ${w.network} transaction hash.` : null;

  async function submit() {
    if (amountProblem || hashProblem) {
      setErrors({ amount: amountProblem ?? undefined, hash: hashProblem ?? undefined });
      setStep(amountProblem ? 2 : 4);
      return;
    }
    setBusy(true);
    setErrors({});
    try {
      const res = await create({ walletId: w.id, claimedCents: amount!, txHash, screenshotId: screenshot ?? undefined });
      router.push(`/dashboard/deposits/${res.depositId}?new=1`);
    } catch (err) {
      const info = errorInfo(err);
      if (info.code === "TX_HASH_USED" || (info.code === "VALIDATION" && /hash/i.test(info.message))) setErrors({ hash: info.message });
      else if (info.code === "BELOW_MINIMUM" || info.code === "ABOVE_MAXIMUM") setErrors({ amount: info.message });
      else setErrors({ form: info.message });
      setBusy(false);
    }
  }

  const show = (n: number) => cn(step === n ? "block" : "hidden", "lg:block");
  const canNext = step === 1 ? true : step === 2 ? !amountProblem : step === 3 ? true : !hashProblem;

  return (
    <div className="flex flex-col items-start gap-5 lg:flex-row">
      <div className="flex w-full min-w-0 flex-col gap-5 lg:flex-[2_1_560px]">
        {/* Mobile wizard header */}
        <div className="flex items-center gap-3 lg:hidden">
          {step > 1 ? (
            <button type="button" aria-label="Previous step" onClick={() => setStep(step - 1)} className="grid size-11 place-items-center rounded-xl border border-white/10 bg-mv-surface">
              <ChevronLeft className="size-[18px]" aria-hidden="true" />
            </button>
          ) : null}
          <div className="flex flex-1 gap-1.5" aria-hidden="true">
            {[1, 2, 3, 4].map((n) => (
              <span key={n} className={cn("h-1 flex-1 rounded-sm", n <= step ? "bg-mv-crimson" : "bg-white/10")} />
            ))}
          </div>
          <span className="text-xs text-mv-dim">Step {step} of 4</span>
        </div>

        <Card className={cn("p-5 sm:p-[26px]", show(1))} aria-label="Choose asset">
          <StepHeading n={1}>Choose a coin &amp; network</StepHeading>
          <div role="radiogroup" aria-label="Deposit wallet" className="mt-[18px] grid grid-cols-1 gap-2.5 min-[400px]:grid-cols-2 xl:grid-cols-3">
            {wallets.map((x) => {
              const on = x.id === w.id;
              return (
                <button
                  key={x.id}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => {
                    setWalletId(x.id);
                    setErrors({});
                  }}
                  className={cn(
                    "flex min-h-[64px] items-center gap-3 rounded-[14px] border-[1.5px] p-3.5 text-left transition-[border-color,background,transform] duration-200 hover:-translate-y-0.5 motion-reduce:hover:translate-y-0",
                    on ? "border-mv-crimson bg-mv-crimson/10" : "border-white/8 bg-white/2 hover:border-mv-crimson/50",
                  )}
                >
                  <CoinBadge coin={x.coin} />
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold">{x.coin}</span>
                    <span className="block truncate text-xs text-mv-dim">{x.network}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </Card>

        <Card className={cn("p-5 sm:p-[26px]", show(2))} aria-label="Amount">
          <StepHeading n={2}>Amount</StepHeading>
          <div className="mt-[18px] grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div className="min-w-0">
              <FieldLabel htmlFor="dep-amount">Amount in USD</FieldLabel>
              <MoneyInput id="dep-amount" valueCents={amount} onChangeCents={(c) => { setAmount(c); setErrors((e) => ({ ...e, amount: undefined })); }} invalid={!!errors.amount} aria-describedby="dep-amount-help" />
              <FieldError id="dep-amount-error" message={errors.amount} />
            </div>
            <div className="min-w-0">
              <span className="mb-2 block text-xs uppercase tracking-[0.12em] text-mv-muted">You&apos;ll send approx.</span>
              <div className="rounded-[13px] border border-white/6 bg-white/3 px-4 py-[13px] font-mono text-lg tabular" aria-live="polite">
                {approxText}
              </div>
            </div>
          </div>
          <p id="dep-amount-help" className="mt-2.5 text-xs text-mv-dim">
            Minimum deposit: {formatUsd(w.minDepositCents)}. {price ? "The crypto amount is an estimate from live prices. " : ""}The final USD credited is confirmed by our team when
            the funds arrive.
          </p>
        </Card>

        <Card className={cn("p-5 sm:p-[26px]", show(3))} aria-label="Send">
          <StepHeading n={3}>Send to this address</StepHeading>
          <div className="mt-[18px] flex flex-col items-center gap-6 sm:flex-row sm:items-center">
            <div className="shrink-0 rounded-2xl bg-white p-3">
              {qr ? (
                // eslint-disable-next-line @next/next/no-img-element -- generated data URL
                <img src={qr} alt={`QR code for the ${w.coin} ${w.network} deposit address`} width={156} height={156} />
              ) : (
                <div className="size-[156px] animate-pulse rounded-lg bg-black/10" />
              )}
            </div>
            <div className="w-full min-w-0 flex-1">
              <p className="text-[13px] text-mv-muted">
                {w.coin} · <b className="text-mv-text">{w.network}</b> network only
              </p>
              <div className="mt-2.5 flex gap-2">
                <code className="min-w-0 flex-1 break-all rounded-xl border border-white/10 bg-mv-ink-2 px-4 py-3.5 font-mono text-[13px] text-mv-text">{w.address}</code>
                <CopyButton value={w.address} label="Copy address" toastText="Address copied" className="h-auto w-12" />
              </div>
              <p className="mt-3.5 flex gap-2.5 rounded-xl border border-mv-gold/30 bg-mv-gold/8 px-3.5 py-3 text-[13px] leading-normal text-mv-pill-pending">
                <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                <span>
                  Only send {w.coin} on {w.network}. Funds sent on another network can&apos;t be recovered.
                </span>
              </p>
            </div>
          </div>
        </Card>

        <Card className={cn("p-5 sm:p-[26px]", show(4))} aria-label="Confirm">
          <StepHeading n={4}>Submit your transaction hash</StepHeading>
          <div className="mt-[18px]">
            <FieldLabel htmlFor="dep-hash">Transaction hash (TxID)</FieldLabel>
            <TextInput
              id="dep-hash"
              value={txHash}
              onChange={(e) => {
                setTxHash(e.target.value);
                setErrors((x) => ({ ...x, hash: undefined }));
              }}
              placeholder="Paste the hash from your wallet or exchange"
              autoComplete="off"
              spellCheck={false}
              className="bg-mv-ink-2 font-mono text-sm"
              invalid={!!errors.hash}
              aria-describedby={errors.hash ? "dep-hash-error" : undefined}
            />
            <FieldError id="dep-hash-error" message={errors.hash} />
          </div>
          <div className="mt-3.5">
            <FileDrop label="Payment screenshot (optional)" hint="JPG, PNG or PDF · max 10 MB" variant="row" purpose="deposit" value={screenshot} onChange={setScreenshot} allowCamera={false} />
          </div>
          <FieldError id="dep-form-error" message={errors.form} />
          <div className="mt-5 hidden flex-wrap items-center justify-between gap-3.5 lg:flex">
            <span className="text-[13px] text-mv-dim">
              Status will show as <b className="text-mv-pill-pending">Pending</b> until an admin confirms receipt.
            </span>
            <Button size="lg" loading={busy} onClick={() => void submit()}>
              I&apos;ve sent the payment
            </Button>
          </div>
        </Card>

        {/* Mobile sticky CTA (docs/08 §8) */}
        <div className="sticky bottom-[calc(96px+env(safe-area-inset-bottom))] z-10 -mx-4 bg-[linear-gradient(180deg,rgba(7,8,12,0),#07080C_30%)] px-4 pb-2 pt-4 sm:-mx-6 sm:px-6 lg:hidden">
          {step < 4 ? (
            <Button size="lg" className="w-full" disabled={!canNext} onClick={() => setStep(step + 1)}>
              {step === 3 ? "I've sent it — next" : "Continue"}
            </Button>
          ) : (
            <Button size="lg" className="w-full shadow-[0_14px_34px_-10px_rgba(215,38,61,0.8)]" loading={busy} onClick={() => void submit()}>
              I&apos;ve sent the payment
            </Button>
          )}
          <p className="mt-2.5 text-center text-[11px] text-mv-dim">Shows as Pending until an admin confirms receipt</p>
        </div>
      </div>

      <aside className="flex w-full min-w-0 flex-col gap-5 lg:flex-[1_1_300px]">
        <Card className="p-6" aria-label="How deposits work">
          <CardTitle className="text-base">How deposits are confirmed</CardTitle>
          <ol className="mt-4 flex flex-col">
            {[
              ["You send & submit", "Send crypto, then paste the transaction hash here.", "text-mv-ember border-mv-ember bg-mv-crimson/12"],
              ["Pending review", "An admin checks the funds arrived in the company wallet.", "text-mv-gold border-mv-gold bg-mv-gold/12"],
              ["Deposited", "The USD amount is credited to your available balance and you get an email.", "text-mv-signal border-mv-signal bg-mv-signal/12"],
            ].map(([t, d, c], i) => (
              <li key={t} className="flex gap-3.5 pb-[18px] last:pb-0">
                <span className={cn("grid size-7 shrink-0 place-items-center rounded-full border-2 text-xs font-bold", c)}>{i + 1}</span>
                <span>
                  <span className="block text-sm font-semibold">{t}</span>
                  <span className="mt-0.5 block text-[13px] leading-normal text-mv-muted">{d}</span>
                </span>
              </li>
            ))}
          </ol>
        </Card>
        <Card className="pb-2.5 pt-6" aria-label="Recent deposits">
          <CardTitle className="px-6 text-base">Your recent deposits</CardTitle>
          <div className="mt-2.5">
            {recent === undefined ? (
              <SkeletonBlock className="mx-6 h-24" />
            ) : recent.length === 0 ? (
              <p className="border-t border-white/5 px-6 py-5 text-sm text-mv-muted">No deposits yet.</p>
            ) : (
              recent.map((r) => (
                <Link key={r.id} href={`/dashboard/deposits/${r.id}`} className="flex items-center justify-between gap-3 border-t border-white/5 px-6 py-3.5 hover:bg-white/2">
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold">
                      {r.coin} · {r.network}
                    </span>
                    <span className="mt-0.5 block text-xs text-mv-dim">{format(r.createdAt, "d MMM yyyy, HH:mm")}</span>
                  </span>
                  <span className="text-right">
                    <span className="block font-mono text-sm tabular">{formatUsd(r.creditedCents ?? r.claimedCents)}</span>
                    <StatusPill tone={depositTone(r.status)} className="mt-1 px-2 py-0.5 text-[11px]">
                      {DEPOSIT_LABEL[r.status]}
                    </StatusPill>
                  </span>
                </Link>
              ))
            )}
          </div>
        </Card>
      </aside>
    </div>
  );
}
