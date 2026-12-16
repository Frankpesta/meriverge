# 09 — Emails (Resend + React Email)

## 1. Setup
- Templates live in `/emails` (React Email components). Preview locally with `pnpm email dev`.
- Sending happens in Convex actions (`convex/emails/send.ts`, `"use node"`): `render(<Template {...props} />)` → `resend.emails.send({ from: EMAIL_FROM, replyTo: EMAIL_REPLY_TO, to, subject, html, text })`. Always send a plain-text version (`render(..., { plainText: true })`).
- Every send writes an `emailDeliveries` row (template, user, status, resend id/error).
- Convex Auth OTP emails (verification, password reset) use the same layout via a custom `sendVerificationRequest` that renders `VerifyEmail` / `ResetPassword`.
- Domain: verify `meriverge.com` in Resend (SPF, DKIM, DMARC `p=quarantine`).

## 2. Layout — `emails/components/Layout.tsx`
Dark, on-brand, works in Gmail/Outlook/Apple Mail (tables via React Email components, inline styles, no web fonts reliance — fallback stack `Sora, Inter, Arial, sans-serif`).
- Outer background `#07080C`, container 600px, card `#0E1118`, radius 20, border `#1A1E28`.
- **Header:** logo (hosted PNG at `${SITE_URL}/email/logo@2x.png`, 160×36) on ink, thin crimson rule (3px) beneath.
- **Body slots:** eyebrow (crimson, uppercase), title (Sora 26/700 white), paragraphs (Inter 15/1.6 `#C9CED8`), optional **info table** (label/value rows, mono values), optional **status pill**, optional **primary button** (crimson `#D7263D`, white text, radius 12, 14px/24px padding), optional secondary link.
- **Security note** (for money/security mails): "Meriverge will never ask for your password or 2FA code."
- **Footer:** contact details + company line from settings, risk warning one-liner, links (Dashboard, Help, Legal), unsubscribe line **only** for broadcast campaigns, © year.
- Preheader text via `<Preview>`.

## 3. Templates

| Key | Trigger | Category | Content highlights |
|---|---|---|---|
| `auth.verify` | sign-up / resend | critical | 6-digit code, expires in 15 min |
| `auth.reset` | forgot password | critical | 6-digit code |
| `account.welcome` | email verified | critical | next step: verify identity (button → /dashboard/verification) |
| `kyc.received` | KYC submitted | critical | under review |
| `kyc.approved` | admin approves | critical | dashboard unlocked, CTA "Make your first deposit" |
| `kyc.rejected` | admin rejects | critical | reason, CTA "Resubmit documents" |
| `deposit.received` | deposit created | critical | ref, coin/network, amount, hash, status Pending |
| `deposit.approved` | admin approves | critical | credited amount (note if differs from claimed), new available balance |
| `deposit.rejected` | admin rejects | critical | reason, support link |
| `withdrawal.requested` | request | critical | ref, amount, fee, net, address (masked middle) |
| `withdrawal.completed` | admin completes | critical | payout hash + explorer link |
| `withdrawal.rejected` | admin rejects | critical | reason, funds returned |
| `withdrawal.cancelled` | user cancels | critical | funds returned |
| `investment.confirmed` | invest | critical | plan, principal, rate, term, payout schedule summary, maturity date, auto-reinvest |
| `investment.earning` | each payout | earnings (opt-out) | amount, payout k of n, plan |
| `investment.matured` | maturity | critical | principal released or auto-reinvested (new ref) |
| `investment.cancelled` | admin cancels | critical | principal returned |
| `referral.reward` | reward | critical | amount, referred first name |
| `balance.adjusted` | admin adjustment with notify | critical | credit/debit, amount, user-facing note (never internal reason) |
| `support.reply` | admin replies | critical | ticket subject, excerpt, CTA view ticket |
| `security.2fa_enabled` / `security.2fa_disabled` / `security.password_changed` | security events | critical | time, device, "wasn't you? contact support" |
| `account.suspended` / `account.reactivated` | admin | critical | support link |
| `admin.direct` | admin → single user | critical | admin-composed content |
| `admin.campaign` | admin → all/segment | announcements (opt-out) | admin-composed content + unsubscribe |
| **Admin alerts** `admin.kyc_new`, `admin.deposit_new`, `admin.withdrawal_new`, `admin.ticket_new`, `admin.contact_new` | events | to `settings.adminNotifyEmail` | summary + deep link into `/admin` |

## 4. Admin-composed emails
- TipTap JSON → React Email blocks via `emails/lib/tiptapToEmail.tsx` (supports paragraph, heading 2/3, bold, italic, link, bullet/ordered list, horizontal rule). Unsupported nodes are dropped.
- Merge fields replaced per recipient: `{{firstName}}`, `{{lastName}}`, `{{email}}` (escape HTML).
- Optional CTA rendered as the primary button.
- Subject ≤ 120 chars; preheader ≤ 150.
- The composer preview uses the same render function via a Convex action `admin.emails.renderPreview` returning HTML into a sandboxed iframe (`sandbox=""`).

## 5. Deliverability & safety
- Batch sends ≤ 100 per Resend batch call, spaced 1 s.
- Do not include balances in broadcast emails.
- All links absolute (`SITE_URL`), UTM optional for campaigns.
- Unsubscribe link: HMAC-signed (`EMAIL_UNSUB_SECRET` env var) one-click (also set `List-Unsubscribe` + `List-Unsubscribe-Post` headers for broadcasts).
