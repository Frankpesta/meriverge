"use client";

import { useMutation } from "convex/react";
import { useRouter } from "next/navigation";
import QRCode from "qrcode";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Card, CardTitle } from "@/components/dashboard/primitives";
import { FieldError, FieldLabel, SelectInput, TextInput } from "@/components/forms/fields";
import { MoneyInput } from "@/components/forms/MoneyInput";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { errorInfo } from "@/lib/errors";
import { isValidAddress, NETWORK_KEYS, NETWORKS } from "@/lib/explorers";
import { cn } from "@/lib/utils";

// docs/06 §13 add/edit form: coin, network, address (validated), label, minimums, fee, toggles, live QR preview.
const COINS = ["USDT", "USDC", "BTC", "ETH", "BNB", "SOL", "LTC", "TRX"];

export type WalletFormValue = {
  coin: string;
  networkKey: string;
  address: string;
  label: string;
  minDepositCents: number | null;
  minWithdrawalCents: number | null;
  withdrawalFeeCents: number | null;
  withdrawalsEnabled: boolean;
  isActive: boolean;
};

export const EMPTY_WALLET: WalletFormValue = {
  coin: "USDT",
  networkKey: "trc20",
  address: "",
  label: "",
  minDepositCents: 2_000,
  minWithdrawalCents: 5_000,
  withdrawalFeeCents: 100,
  withdrawalsEnabled: true,
  isActive: true,
};

export function WalletForm({
  walletId,
  initial = EMPTY_WALLET,
  compact = false,
  onSaved,
}: {
  walletId?: Id<"wallets">;
  initial?: WalletFormValue;
  compact?: boolean;
  onSaved?: (id: Id<"wallets">) => void;
}) {
  const create = useMutation(api.admin.wallets.create);
  const update = useMutation(api.admin.wallets.update);
  const router = useRouter();
  const [v, setV] = useState<WalletFormValue>(initial);
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [qr, setQr] = useState<{ for: string; url: string } | null>(null);
  const addressOk = isValidAddress(v.networkKey, v.address);

  useEffect(() => {
    if (!addressOk) return;
    let alive = true;
    const value = v.address.trim();
    void QRCode.toDataURL(value, { margin: 1, width: 200 }).then((url) => alive && setQr({ for: value, url }));
    return () => {
      alive = false;
    };
  }, [addressOk, v.address]);

  const set = <K extends keyof WalletFormValue>(k: K, val: WalletFormValue[K]) => setV((x) => ({ ...x, [k]: val }));

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!addressOk) return setError(`Enter a valid ${NETWORKS[v.networkKey as keyof typeof NETWORKS]?.label ?? ""} address.`);
    if (v.minDepositCents === null || v.minWithdrawalCents === null || v.withdrawalFeeCents === null) return setError("Fill in the minimums and the fee.");
    setBusy(true);
    setError(undefined);
    const payload = {
      coin: v.coin,
      networkKey: v.networkKey,
      address: v.address,
      label: v.label || undefined,
      minDepositCents: v.minDepositCents,
      minWithdrawalCents: v.minWithdrawalCents,
      withdrawalFeeCents: v.withdrawalFeeCents,
      withdrawalsEnabled: v.withdrawalsEnabled,
      isActive: v.isActive,
    };
    try {
      if (walletId) {
        await update({ walletId, ...payload });
        toast.success("Wallet updated");
        onSaved?.(walletId);
      } else {
        const id = await create(payload);
        toast.success(`${v.coin} wallet added`);
        setV(EMPTY_WALLET);
        if (onSaved) onSaved(id);
        else router.push("/admin/wallets");
      }
    } catch (err) {
      setError(errorInfo(err).message);
    } finally {
      setBusy(false);
    }
  }

  const fld = "bg-mv-ink-2 py-3 text-sm";
  const showQr = addressOk && qr?.for === v.address.trim();
  return (
    <Card className={cn("p-[22px]", compact && "border-mv-crimson/30")}>
      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-3.5" aria-label={walletId ? "Edit wallet" : "Add wallet"}>
        <CardTitle className="text-[17px]">{walletId ? "Edit wallet" : "Add a wallet"}</CardTitle>
        <div className={cn("grid gap-3.5", compact ? "grid-cols-1" : "grid-cols-1 md:grid-cols-2")}>
          <div>
            <FieldLabel htmlFor="w-coin">Coin</FieldLabel>
            <TextInput id="w-coin" list="w-coins" value={v.coin} onChange={(e) => set("coin", e.target.value.toUpperCase())} className={cn(fld, "font-mono uppercase")} />
            <datalist id="w-coins">
              {COINS.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
          </div>
          <div>
            <FieldLabel htmlFor="w-net">Network</FieldLabel>
            <SelectInput id="w-net" value={v.networkKey} onChange={(e) => set("networkKey", e.target.value)} className={fld}>
              {NETWORK_KEYS.map((k) => (
                <option key={k} value={k}>
                  {NETWORKS[k].label}
                </option>
              ))}
            </SelectInput>
          </div>
        </div>
        <div>
          <FieldLabel htmlFor="w-addr">Wallet address</FieldLabel>
          <TextInput
            id="w-addr"
            value={v.address}
            onChange={(e) => set("address", e.target.value.trim())}
            placeholder="Company wallet address"
            spellCheck={false}
            autoComplete="off"
            invalid={v.address !== "" && !addressOk}
            className={cn(fld, "font-mono text-[13px]")}
            aria-describedby="w-addr-help"
          />
          <p id="w-addr-help" className={cn("mt-1.5 text-xs", v.address && !addressOk ? "text-mv-danger" : "text-mv-dim")}>
            {v.address && !addressOk ? `Not a valid ${NETWORKS[v.networkKey as keyof typeof NETWORKS].label} address.` : "Checked against the selected network's address format."}
          </p>
        </div>
        <div>
          <FieldLabel htmlFor="w-label" hint="(internal)">
            Label
          </FieldLabel>
          <TextInput id="w-label" value={v.label} onChange={(e) => set("label", e.target.value)} placeholder="e.g. Treasury hot wallet 2" maxLength={60} className={fld} />
        </div>
        <div className={cn("grid gap-3.5", compact ? "grid-cols-1" : "grid-cols-1 md:grid-cols-3")}>
          <div>
            <FieldLabel htmlFor="w-mindep">Min deposit</FieldLabel>
            <MoneyInput id="w-mindep" valueCents={v.minDepositCents} onChangeCents={(c) => set("minDepositCents", c)} className="py-3 text-sm" />
          </div>
          <div>
            <FieldLabel htmlFor="w-minwd">Min withdrawal</FieldLabel>
            <MoneyInput id="w-minwd" valueCents={v.minWithdrawalCents} onChangeCents={(c) => set("minWithdrawalCents", c)} className="py-3 text-sm" />
          </div>
          <div>
            <FieldLabel htmlFor="w-fee">Withdrawal fee</FieldLabel>
            <MoneyInput id="w-fee" valueCents={v.withdrawalFeeCents} onChangeCents={(c) => set("withdrawalFeeCents", c)} className="py-3 text-sm" />
          </div>
        </div>
        <label className="flex items-center justify-between gap-3 text-sm">
          <span>Shown on the deposit page</span>
          <Switch checked={v.isActive} onCheckedChange={(c) => set("isActive", c)} aria-label="Active" />
        </label>
        <label className="flex items-center justify-between gap-3 text-sm">
          <span>Allow withdrawals in this coin</span>
          <Switch checked={v.withdrawalsEnabled} onCheckedChange={(c) => set("withdrawalsEnabled", c)} aria-label="Withdrawals enabled" />
        </label>
        {showQr ? (
          <div className="flex items-center gap-3 rounded-xl bg-white/3 p-3">
            {/* eslint-disable-next-line @next/next/no-img-element -- generated data URL */}
            <img src={qr!.url} alt="QR preview" width={88} height={88} className="rounded-md bg-white p-1" />
            <p className="text-xs leading-normal text-mv-dim">This is the QR users will scan. Double-check the network before saving.</p>
          </div>
        ) : (
          <p className="text-xs leading-normal text-mv-dim">The QR code is generated from the address automatically. Double-check the network before saving.</p>
        )}
        <FieldError id="w-error" message={error} />
        <Button type="submit" loading={busy}>
          {walletId ? "Save changes" : "Save wallet"}
        </Button>
      </form>
    </Card>
  );
}
