# 01 — Product Spec

## 1. What Meriverge is

Meriverge is a registered investment company's web platform. Investors sign up, verify their identity, deposit crypto into company-managed wallets, and buy **fixed-rate investment plans** across services (Crypto, Forex, Metals, Energy, Real estate, EV charging spots, Retirement). Earnings are credited on each plan's schedule; principal is returned (or auto-reinvested) at maturity. Withdrawals are paid out manually in crypto by the admin.

Three surfaces, one Next.js app:

1. **Marketing site** (public) — Home, About, Products & services, Markets, Help (FAQ + contact), Legal, Sign up / Sign in.
2. **User dashboard** (`/dashboard/*`) — KYC-gated.
3. **Admin back office** (`/admin/*`) — admin-only.

## 2. Roles

| Role | How assigned | Can do |
|---|---|---|
| `user` | Default on sign-up | Everything in `/dashboard`, only on their own data, only after KYC approval (except KYC, profile/security settings, notifications, support) |
| `admin` | Seeded via `ADMIN_EMAILS` env var on first sign-in, or promoted by another admin | Everything in `/admin`. Full control of the platform. Admins do **not** have a user dashboard balance (if an admin needs one, use a separate user account). |

Single admin role — no granular permissions in v1.

## 3. Account lifecycle

```
sign-up → email OTP verified → KYC: not_submitted → pending → approved ✔
                                                     ↘ rejected → (resubmit) → pending
account.status: active | suspended
```

- After email verification the user is sent to `/dashboard/verification` (the KYC page). Every other dashboard route redirects there until `kycStatus === "approved"`.
- Allowed before approval: `/dashboard/verification`, `/dashboard/settings/*`, `/dashboard/notifications`, `/dashboard/support/*`, sign-out.
- **Suspended** users can sign in but see only `/dashboard/suspended` (contact support). All their mutations are blocked. Admin can suspend/unsuspend with a reason.

## 4. KYC (manual, no tiers)

User submits, in one form:
- **Proof of identity**: document type (Passport, National identity card, Driver's licence, Residence permit — internationally accepted, D62), document number, **front image**, **back image** (not needed for a passport).
- **Proof of address**: document type (Utility bill, Bank statement, Tenancy agreement, Government letter), **one file** (image or PDF).
- Confirmation checkbox.

Files: JPG/PNG/WEBP/PDF, ≤ 10 MB each, stored in Convex storage, viewable **only** by admins (signed URLs).

Admin reviews → **Approve** (unlocks dashboard, email sent) or **Reject** with a required reason (email sent, user can resubmit; previous submission kept in history).

## 5. Money model

- All balances in **USD**, stored as **integer cents**.
- Each user has one `balances` row with buckets:
  - `availableCents` — deposits credited, matured principal, referral rewards, admin credits. Spendable and withdrawable.
  - `earningsCents` — credited plan earnings not yet withdrawn or reinvested. Spendable and withdrawable.
  - `investedCents` — principal locked in active investments.
  - `pendingWithdrawalCents` — funds held for withdrawal requests awaiting admin action.
- **Withdrawable** = `availableCents + earningsCents`.
- **Total balance** (shown on dashboard) = `available + earnings + invested + pendingWithdrawal`.
- Lifetime stats kept on the same row: `lifetimeDepositedCents`, `lifetimeWithdrawnCents`, `lifetimeEarningsCents`, `lifetimeReferralCents`.
- Every change is a **ledger entry** (see `04-business-logic.md`). The ledger is append-only.

## 6. Deposits (crypto only, manual confirmation)

1. User picks an **active company wallet** (coin + network), enters the **USD amount** they intend to deposit (≥ the wallet's min deposit).
2. User sees the wallet address + QR + network warning, sends crypto from their own wallet/exchange.
3. User submits the **transaction hash** (required) and an optional **payment screenshot**.
4. Deposit is created with status **`pending`**. It does **not** affect balances.
5. Admin checks the hash on the block explorer / the company wallet, confirms receipt, enters the **USD amount to credit** (pre-filled with the claimed amount, editable), ticks "I confirmed funds arrived", and **approves** → status **`deposited`**, `availableCents += creditedCents`, email + notification sent. Referral reward triggered if it's the user's first deposited deposit.
6. Or admin **rejects** with a reason → status **`rejected`**, email + notification sent.
7. A transaction hash can be used **once** across the whole platform (unique per network). Users can **cancel** their own deposit while it's `pending`.

## 7. Plans & investments (fixed rate)

Admin creates plans with:
- Service (category), tier label, name, short description
- **Fixed rate %** and **rate period** (`day` | `week` | `month` | `term`)
- **Term** (value + unit: days | weeks | months)
- **Min / max** amount (USD)
- **Payout frequency** (`daily` | `weekly` | `monthly` | `at_maturity`)
- Flags: popular badge, allow auto-reinvest, active/visible, sort order, accent colour (from service)

Rules:
- Editing a plan creates a **new version**. Existing investments keep a **snapshot** of the terms they were bought on.
- **Retiring** a plan hides it from users; active investments continue to maturity.
- User invests from **withdrawable funds** (available first, then earnings). Amount must be within min/max and ≤ withdrawable.
- At purchase user chooses **auto-reinvest** on/off (only if the plan allows it). Can toggle it until 24 h before maturity.
- Earnings are credited on schedule into `earningsCents`. Principal is **locked** until maturity.
- At maturity: final payout credited; principal returns to `availableCents`, **or** if auto-reinvest is on, a new investment is created in the same plan (latest active version; if the plan was retired, principal is released instead and the user is notified).
- No early exit for users in v1. Admin can **cancel** an investment (returns principal to available, with a required reason, audited).

## 8. Withdrawals

1. User enters coin/network (from active wallets' coins), destination address, USD amount, and their **2FA code** if 2FA is on (strongly recommended; required if the admin enables "require 2FA for withdrawals" in settings).
2. Validation: amount ≥ coin min withdrawal; amount ≤ withdrawable; fee = coin fee (fixed USD); user receives `amount − fee` worth of crypto.
3. On submit: status **`pending`**; `amount` moves from withdrawable (earnings first, then available) into `pendingWithdrawalCents`.
4. Admin sends crypto from the company wallet, pastes the **payout transaction hash**, marks **`completed`** → `pendingWithdrawalCents -= amount`, `lifetimeWithdrawnCents += amount`, email sent with the hash.
5. Or admin **rejects** with a reason → funds returned to `availableCents`, email sent.
6. User may **cancel** while `pending` → funds returned to `availableCents`.

## 9. Referrals

- Every user gets a referral code (6–8 chars) and link `https://<domain>/r/<CODE>` (sets a 30-day cookie; sign-up form also has an optional code field).
- One level only. When a referred user's **first** deposit becomes `deposited`, the referrer receives `referralPercent` (admin setting, default 5%) of the credited amount into `availableCents`. Once per referred user, ever.
- Self-referral blocked; referrer must exist and be `active`.

## 10. Support

- Users open tickets (subject, category, message, optional attachments ≤ 3 × 10 MB), reply in a thread, and see status `open` → `answered` → `closed` (user or admin can close; user reply reopens).
- Admin sees all tickets, replies, changes status, assigns priority.
- Tawk.to live chat widget on marketing site and dashboard (not on `/admin`). Logged-in users are identified to Tawk (name, email, ref).

## 11. Notifications

- In-app notification centre (bell in top bar + `/dashboard/notifications`) and email for every event in `09-emails.md`.
- Per-user email preferences for non-critical categories (earnings credited, marketing/announcements). Security, KYC, deposit, withdrawal, and account emails are always sent.

## 12. Admin email messaging (NEW)

Admins can send branded emails from `/admin/emails`:
- **Audience:** a single user (search by name/email/ref), **all users**, or a **segment** (KYC approved, KYC pending, active investors (≥1 active investment), users with zero deposits, suspended excluded by default).
- **Compose:** subject, preheader, rich-text body (headings, bold, links, lists, one optional CTA button with label + URL). Rendered inside the Meriverge React Email layout.
- **Preview** (desktop/mobile), **send test** to the admin's own email, then **send now** or **schedule** for a date/time.
- Broadcasts (all / segment) respect the user's "announcements" email preference and include an unsubscribe link for that category. Direct emails to a single user are always delivered (they're account communication) and also appear in that user's in-app notifications.
- Sending is batched via Resend's batch API from a Convex action (≤ 100 per batch, scheduled in chunks), with per-recipient delivery status stored.
- Campaign history with recipient counts, sent/failed counts, and per-recipient status. Every send is audited.

## 13. Platform settings (admin)

- Referral %, require 2FA for withdrawals (bool), support contact details (phone, email, WhatsApp, Telegram, address) used across the site, company register details shown on Legal page (legal name, RC number, jurisdiction, incorporation date, regulator, licence no.), maintenance mode (blocks user mutations with a banner), admin notification email.

## 14. Out of scope for v1

Community fund, CSV/PDF exports, landing-page live activity feed (the section is built but hidden behind a setting until it's wired to real data — see `07-marketing-site.md`), fiat deposits, third-party KYC, multi-level referrals, granular admin roles, early withdrawal of principal, mobile apps.
