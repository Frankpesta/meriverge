import type { ReactElement } from "react";
import type { EmailBrand } from "./components/theme";
import AccountWelcome from "./templates/AccountWelcome";
import AccountStatus, { accountStatusSubjects, type AccountStatusKind } from "./templates/AccountStatus";
import AdminAlert from "./templates/AdminAlert";
import AdminComposed from "./templates/AdminComposed";
import SupportReply, { supportReplySubject } from "./templates/SupportReply";
import BalanceAdjusted, { balanceAdjustedSubject } from "./templates/BalanceAdjusted";
import KycStatus, { kycSubjects, type KycStatusKind } from "./templates/KycStatus";
import AuthCode from "./templates/AuthCode";
import WithdrawalStatus, { withdrawalSubjects, type WithdrawalKind } from "./templates/WithdrawalStatus";
import InvestmentEmail, { investmentSubject, type InvestmentKind } from "./templates/InvestmentEmail";
import DepositStatus, { depositSubjects, type DepositKind } from "./templates/DepositStatus";
import ReferralReward from "./templates/ReferralReward";
import SecurityEvent, { securitySubject, type SecurityEventKind } from "./templates/SecurityEvent";

// Template registry: key → subject + element. Keys follow docs/09-emails.md §3.
// Props arrive untyped from Convex (v.any()), so each entry narrows them defensively.

type Props = Record<string, unknown>;
const str = (p: Props, k: string): string => (typeof p[k] === "string" ? (p[k] as string) : "");

/** Props may carry `whenMs`; formatted in UTC so every email shows an unambiguous time. */
const when = (p: Props): string =>
  new Date(typeof p.whenMs === "number" ? p.whenMs : Date.now()).toLocaleString("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "UTC",
  }) + " UTC";

const kyc = (kind: KycStatusKind): Entry => ({
  subject: () => kycSubjects[kind],
  render: (brand, p) => <KycStatus brand={brand} kind={kind} firstName={str(p, "firstName")} reason={str(p, "reason")} />,
});

const rows = (p: Props): Array<[string, string]> =>
  Array.isArray(p.rows)
    ? (p.rows as unknown[]).filter((r): r is [string, string] => Array.isArray(r) && r.length === 2).map(([a, b]) => [String(a), String(b)])
    : [];

/** Admin alerts share one layout; `title`, `intro`, `rows`, `path`, `cta` come from the caller. */
const adminAlert: Entry = {
  subject: (p) => `[Meriverge admin] ${str(p, "title")}`,
  render: (brand, p) => (
    <AdminAlert brand={brand} title={str(p, "title")} intro={str(p, "intro")} rows={rows(p)} path={str(p, "path") || "/admin"} cta={str(p, "cta") || "Open admin"} />
  ),
};

const num = (p: Props, k: string): number => (typeof p[k] === "number" ? (p[k] as number) : 0);
const optNum = (p: Props, k: string): number | undefined => (typeof p[k] === "number" ? (p[k] as number) : undefined);

const deposit = (kind: DepositKind): Entry => ({
  subject: (p) => depositSubjects[kind](str(p, "ref")),
  render: (brand, p) => (
    <DepositStatus
      brand={brand}
      kind={kind}
      firstName={str(p, "firstName")}
      reference={str(p, "ref")}
      depositId={str(p, "depositId")}
      coin={str(p, "coin")}
      network={str(p, "network")}
      claimedCents={num(p, "claimedCents")}
      creditedCents={optNum(p, "creditedCents")}
      availableCents={optNum(p, "availableCents")}
      txHash={str(p, "txHash")}
      reviewHours={optNum(p, "reviewHours")}
      reason={str(p, "reason")}
    />
  ),
});

const RATE_PERIOD: Record<string, string> = { day: "per day", week: "per week", month: "per month", term: "per term" };
const PAYOUT: Record<string, string> = { daily: "Daily", weekly: "Weekly", monthly: "Monthly", at_maturity: "At maturity" };
const dateUtc = (ms: number) => new Date(ms).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

const investment = (kind: InvestmentKind): Entry => ({
  subject: (p) => investmentSubject({ kind, planName: str(p, "planName"), amountCents: optNum(p, "amountCents"), outcome: str(p, "outcome") }),
  render: (brand, p) => (
    <InvestmentEmail
      brand={brand}
      kind={kind}
      firstName={str(p, "firstName")}
      planName={str(p, "planName")}
      reference={str(p, "ref")}
      investmentId={str(p, "investmentId")}
      principalCents={optNum(p, "principalCents")}
      amountCents={optNum(p, "amountCents")}
      earnedCents={optNum(p, "earnedCents")}
      totalEarningsCents={optNum(p, "totalEarningsCents")}
      rateLabel={optNum(p, "rateBps") !== undefined ? `${(num(p, "rateBps") / 100).toLocaleString("en-US", { maximumFractionDigits: 2 })}% ${RATE_PERIOD[str(p, "ratePeriod")] ?? ""}` : undefined}
      termLabel={optNum(p, "termValue") !== undefined ? `${num(p, "termValue")} ${str(p, "termUnit")}` : undefined}
      payoutLabel={PAYOUT[str(p, "payoutFrequency")]}
      payoutsTotal={optNum(p, "payoutsTotal") ?? optNum(p, "total")}
      index={optNum(p, "index")}
      maturesOn={optNum(p, "endAt") !== undefined ? dateUtc(num(p, "endAt")) : undefined}
      autoReinvest={p.autoReinvest === true}
      outcome={str(p, "outcome") === "reinvested" ? "reinvested" : "released"}
      newRef={str(p, "newRef")}
      reason={str(p, "reason")}
    />
  ),
});

const withdrawal = (kind: WithdrawalKind): Entry => ({
  subject: (p) => withdrawalSubjects[kind](str(p, "ref")),
  render: (brand, p) => (
    <WithdrawalStatus
      brand={brand}
      kind={kind}
      firstName={str(p, "firstName")}
      reference={str(p, "ref")}
      withdrawalId={str(p, "withdrawalId")}
      coin={str(p, "coin")}
      network={str(p, "network")}
      networkKey={str(p, "networkKey")}
      amountCents={num(p, "amountCents")}
      feeCents={num(p, "feeCents")}
      netCents={num(p, "netCents")}
      address={str(p, "address")}
      txHash={str(p, "txHash")}
      reason={str(p, "reason")}
    />
  ),
});

const security = (kind: SecurityEventKind): Entry => ({
  subject: () => securitySubject(kind),
  render: (brand, p) => <SecurityEvent brand={brand} kind={kind} firstName={str(p, "firstName")} when={when(p)} />,
});

const accountStatus = (kind: AccountStatusKind): Entry => ({
  subject: () => accountStatusSubjects[kind],
  render: (brand, p) => <AccountStatus brand={brand} kind={kind} firstName={str(p, "firstName")} reason={str(p, "reason")} />,
});

const direction = (p: Props): "credit" | "debit" => (str(p, "direction") === "debit" ? "debit" : "credit");

const balanceAdjusted: Entry = {
  subject: (p) => balanceAdjustedSubject(direction(p)),
  render: (brand, p) => (
    <BalanceAdjusted
      brand={brand}
      firstName={str(p, "firstName")}
      direction={direction(p)}
      bucket={str(p, "bucket") === "earnings" ? "earnings" : "available"}
      amountCents={num(p, "amountCents")}
      note={str(p, "note")}
      reference={str(p, "ref")}
      entryId={str(p, "entryId")}
    />
  ),
};

const supportReply: Entry = {
  subject: (p) => supportReplySubject(num(p, "number"), str(p, "subject")),
  render: (brand, p) => (
    <SupportReply brand={brand} firstName={str(p, "firstName")} subject={str(p, "subject")} number={num(p, "number")} ticketId={str(p, "ticketId")} excerpt={str(p, "excerpt")} />
  ),
};

/** Admin-composed: `merge` carries the recipient's merge data; `unsubscribeUrl` only for broadcasts. */
const composed: Entry = {
  subject: (p) => {
    const m = (p.merge ?? {}) as Record<string, string>;
    return str(p, "subject").replace(/\{\{\s*(firstName|lastName|email)\s*\}\}/g, (_, k: string) => m[k] ?? "");
  },
  render: (brand, p) => {
    const m = (p.merge ?? {}) as Record<string, unknown>;
    const merge = { firstName: String(m.firstName ?? ""), lastName: String(m.lastName ?? ""), email: String(m.email ?? "") };
    return (
      <AdminComposed
        brand={brand}
        subject={str(p, "subject")}
        preheader={str(p, "preheader")}
        bodyJson={p.bodyJson}
        ctaLabel={str(p, "ctaLabel")}
        ctaUrl={str(p, "ctaUrl")}
        merge={merge}
        unsubscribeUrl={str(p, "unsubscribeUrl") || undefined}
      />
    );
  },
};

type Entry = { subject: (p: Props) => string; render: (brand: EmailBrand, p: Props) => ReactElement };

export const templates = {
  "auth.verify": {
    subject: (p) => `${str(p, "code")} is your Meriverge verification code`,
    render: (brand, p) => <AuthCode brand={brand} code={str(p, "code")} purpose="verify" minutes={15} />,
  },
  "auth.reset": {
    subject: (p) => `${str(p, "code")} is your Meriverge password reset code`,
    render: (brand, p) => <AuthCode brand={brand} code={str(p, "code")} purpose="reset" minutes={15} />,
  },
  "account.welcome": {
    subject: () => "Welcome to Meriverge — verify your identity",
    render: (brand, p) => <AccountWelcome brand={brand} firstName={str(p, "firstName")} />,
  },
  "kyc.received": kyc("received"),
  "kyc.approved": kyc("approved"),
  "kyc.rejected": kyc("rejected"),
  "deposit.received": deposit("received"),
  "deposit.approved": deposit("approved"),
  "deposit.rejected": deposit("rejected"),
  "account.suspended": accountStatus("suspended"),
  "account.reactivated": accountStatus("reactivated"),
  "balance.adjusted": balanceAdjusted,
  "support.reply": supportReply,
  "admin.direct": composed,
  "admin.campaign": composed,
  "referral.reward": {
    subject: (p) => `You earned a ${new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(num(p, "amountCents") / 100)} referral reward`,
    render: (brand, p) => (
      <ReferralReward brand={brand} firstName={str(p, "firstName")} referredFirstName={str(p, "referredFirstName")} amountCents={num(p, "amountCents")} />
    ),
  },
  "investment.confirmed": investment("confirmed"),
  "investment.earning": investment("earning"),
  "investment.matured": investment("matured"),
  "investment.cancelled": investment("cancelled"),
  "withdrawal.requested": withdrawal("requested"),
  "withdrawal.completed": withdrawal("completed"),
  "withdrawal.rejected": withdrawal("rejected"),
  "withdrawal.cancelled": withdrawal("cancelled"),
  "admin.kyc_new": adminAlert,
  "admin.deposit_new": adminAlert,
  "admin.withdrawal_new": adminAlert,
  "admin.ticket_new": adminAlert,
  "admin.contact_new": adminAlert,
  "security.2fa_enabled": security("2fa_enabled"),
  "security.2fa_disabled": security("2fa_disabled"),
  "security.password_changed": security("password_changed"),
} satisfies Record<string, Entry>;

export type TemplateKey = keyof typeof templates;

export function isTemplateKey(key: string): key is TemplateKey {
  return Object.prototype.hasOwnProperty.call(templates, key);
}
