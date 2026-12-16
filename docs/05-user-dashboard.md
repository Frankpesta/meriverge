# 05 — User Dashboard (`/dashboard/*`)

Legend: 🎨 = in the design canvas (match it) · 🆕 = not in the canvas (build from the design system so it looks native).

## 0. Shell (all dashboard pages) 🎨

**Desktop (≥ 1024px):** fixed-width sidebar (264px) + content. Sidebar: logo, nav (Dashboard, Plans, Investments, Deposit, Withdraw, Transactions, Referrals, Support, Settings), available-balance card with "Deposit funds" button, user card with sign-out. Active item: crimson gradient + left inset bar. Top bar: page title + subtitle, search (searches the user's own transactions/investments/tickets by ref), notifications bell with unread dot + popover (latest 8, "View all"), avatar menu (Profile, Security, Sign out).

**Mobile (< 1024px):** top bar with menu button (opens sidebar as a left drawer — shadcn `Sheet`), logo, bell. **Bottom tab bar** (fixed, safe-area aware): Home, Plans, **Deposit** (raised crimson centre button), Activity (transactions), Profile (settings). Content gets `pb-28` so nothing hides behind it.

**Unverified state:** sidebar shows "Verification" first; every other item is dimmed with a lock icon and links to `/dashboard/verification`. The bottom tab bar shows only Verification, Support and Profile.

**Global banners** (top of content): maintenance mode message; "Turn on 2FA" nudge (dismissible for 7 days) when 2FA is off.

**States everywhere:** skeletons that match final layout while loading; friendly empty states with an illustration-style icon + one CTA; inline error card with retry.

---

## 1. `/dashboard/verification` — KYC gate 🎨
- Stepper: Account created ✓ → Email verified ✓ → Identity documents → Admin approval.
- **Form state** (`not_submitted` or `rejected`): two fieldsets exactly as designed — (1) Proof of identity: document type select, document number, front upload, back upload (hidden for passport); (2) Proof of address: type select, single upload. Confirmation checkbox. Submit.
  - Upload tiles: drag-and-drop + tap to browse, image thumbnail preview / PDF icon + filename, replace and remove buttons, progress bar during upload, client checks (type, ≤ 10 MB), camera capture on mobile (`accept="image/*" capture="environment"` offered as a second button "Take photo").
- **Rejected:** red banner with the admin's reason above the form; form pre-filled with doc types/number.
- **Pending:** replaces form with the "Documents under review" card (spinner ring, submitted time, status pill). Shows "We'll email you" and a link to Support.
- **Approved:** redirect to `/dashboard` with a one-time success toast + confetti-free subtle check animation.
- Sidebar aside: photo checklist + "Why we ask".

## 2. `/dashboard` — Home 🎨
Data: `dashboard.home` query (balances, series, allocation, active investments top 4, recent ledger 5, referral code).
- 4 KPI cards: Total balance (+ % change this month), Available (withdrawable), Invested (n active plans), Total earnings (lifetime + this month). Each with a Recharts sparkline (`LineChart`, no axes).
- **Portfolio value** `AreaChart`: series = daily total balance (from ledger `after` snapshots), range tabs 7D/1M/3M/1Y/ALL, gradient fill crimson, dashed gold line = invested, custom tooltip card, Y-axis $k format, responsive container. Empty state for new users: "Your chart starts with your first deposit".
- **Allocation** `PieChart` donut by service (active principal) with centre label and legend list.
- **Earnings** `BarChart` monthly credited earnings this year, current month highlighted.
- **Active investments** list: name, service · payout frequency, principal, earned so far, progress bar (time elapsed), days left, auto-reinvest state → links to investment detail.
- **Recent transactions** (5) → `/dashboard/transactions/[id]`.
- Quick actions (Deposit, Withdraw, Invest) + Invite & earn card with copy link.
- Mobile order: balance hero card (total + mini area chart + 3 sub-balances) → quick actions row → active plans horizontal scroll → recent activity → charts stacked.

## 3. `/dashboard/plans` — Plans 🎨
- Service tabs (All + each service that has active plans) — horizontally scrollable chips on mobile.
- Plans grouped by service with heading + count. Plan card: accent bar, tier label, Popular badge, name, big rate + period, term, amount range, payout frequency, CTA.
- Desktop: selecting a card fills the **Invest panel** on the right. Mobile: CTA opens a bottom `Sheet` with the same panel.
- Invest panel: amount input (currency mask), Available + min/max hints, quick % chips (25/50/75/Max of withdrawable, clamped to max), live calculation from `lib/schedule.ts` (earnings per payout, total earnings, number of payouts, maturity date), auto-reinvest switch (hidden if not allowed), plan terms link, Confirm → confirmation dialog summarising everything → `investments.create` → success screen with link to the investment.
- Insufficient funds: CTA turns into "Deposit to invest".

## 4. `/dashboard/plans/[planId]` 🆕
Plan detail for sharing/deep-links: hero with rate, terms grid, description, payout schedule explainer (timeline of payouts for an example $1,000), risk note, the same Invest panel. 404 if plan not active.

## 5. `/dashboard/investments` 🆕
- Tabs: Active · Matured · All.
- Summary row: total invested, expected earnings remaining, next payout (date + amount).
- Cards (mobile) / table (desktop): ref, plan, principal, rate, earned/expected, progress, next payout, maturity, auto-reinvest pill, status. Click → detail.

## 6. `/dashboard/investments/[investmentId]` 🆕
- Header: plan name, service chip, status pill, ref, "Started 12 Dec 2026 · Matures 12 Dec 2027".
- Stats: principal, rate, earned so far, expected total, payouts made (8/12).
- Recharts `AreaChart` of cumulative earnings (actual solid, projected dashed).
- **Payout schedule table:** # · scheduled date · amount · status (Paid with date / Upcoming) — all payouts listed.
- Auto-reinvest switch (disabled within 24 h of maturity, with explanation).
- Terms snapshot card ("These are the terms you invested on") + link to plan terms.
- Related ledger entries list.
- If reinvested: link "Continued in INV-000412" / "Continued from INV-000101".

## 7. `/dashboard/deposit` — Deposit 🎨
Four numbered cards (desktop two-column with "How deposits are confirmed" + "Your recent deposits" aside; mobile is a 4-step wizard with progress bar and sticky bottom CTA):
1. Choose coin & network — grid of active wallets (coin badge, code, network).
2. Amount in USD — approx crypto amount from `/api/market` price (labelled "approx."), minimum from wallet.
3. Send to this address — QR (generated client-side with `qrcode`), address with copy button (toast "Address copied"), network warning.
4. Submit transaction hash (+ optional screenshot upload) → `deposits.create` → redirect to deposit detail with success state.
Errors: `TX_HASH_USED` shown inline under the hash field.

## 8. `/dashboard/deposits/[depositId]` 🆕
- Status hero: Pending (gold, animated ring, "Usually reviewed within [X] hours"), Deposited (green check, credited amount), Rejected (red, reason), Cancelled.
- Timeline: Submitted → Under review → Deposited/Rejected with timestamps.
- Details: ref, coin/network, wallet address sent to, claimed amount, credited amount (if any, with note if it differs), tx hash (copy + "View on explorer" link built from `lib/explorers.ts`), screenshot thumbnail.
- Actions: Cancel deposit (pending only, confirm dialog), Contact support (prefills a ticket with the ref).

## 9. `/dashboard/withdraw` — Withdraw 🎨
- Three summary cards: Withdrawable now, Locked principal (with next release date), Pending withdrawals.
- Form: coin & network select (wallets with withdrawals enabled), destination address (validated per network, paste button), amount (Max button), live quote (fee, minimum, you'll receive), 2FA six-box OTP input (auto-advance, paste-to-fill) when required, Request → confirm dialog (shows address with first/last 6 chars highlighted) → `withdrawals.request` → detail page.
- If 2FA required but not set up: card "Set up 2FA to withdraw" linking to security settings.
- Aside: withdrawal history (latest 5) → detail.

## 10. `/dashboard/withdrawals/[withdrawalId]` 🆕
Same pattern as deposit detail: status hero, timeline (Requested → Processing → Sent/Rejected/Cancelled), details (ref, coin/network, destination, amount, fee, net, payout hash + explorer link when completed, rejection reason), Cancel (pending only), Contact support.

## 11. `/dashboard/transactions` — Transactions 🎨
- Summary cards: total deposited, total withdrawn, earnings credited, pending.
- Type tabs: All, Deposits, Withdrawals, Investments, Earnings, Referrals, Adjustments; period select (30d, 90d, this year, all). Search by ref.
- Source of truth = `ledgerEntries` **plus** pending/rejected deposits and withdrawals (which have no balance effect or only a hold) merged into one feed by a `transactions.feed` query that returns a unified row shape `{ kind, id, ref, title, subtitle, status, amountCents, sign, createdAt, href }`.
- Desktop table, mobile list rows (icon, title, subtitle, amount, status pill). Pagination 25. **No export.**

## 12. `/dashboard/transactions/[entryId]` 🆕
Ledger entry detail: big amount with sign, type, status, ref, date/time, description, balance effect table (Available / Earnings / Invested / Pending withdrawal: before → after, from the `after` snapshot minus deltas), links to the related deposit/withdrawal/investment, "Report a problem" → new support ticket prefilled. For admin adjustments show only the user-facing note.

## 13. `/dashboard/referrals` — Referrals 🎨
Hero with % (from settings), link + copy, code, share buttons (WhatsApp `https://wa.me/?text=`, X intent, native `navigator.share` on mobile). Stats: invited, first deposits made, rewards earned, awaiting deposit. Table of referred people (display name masked as first name + initial, joined date, status: Awaiting deposit / Deposit pending / Rewarded, reward). "How it works" steps.

## 14. `/dashboard/support` — Support 🎨
Desktop: ticket list (left) + conversation (right). Mobile: list page; tapping opens `/dashboard/support/[ticketId]`. Live-chat online card.

## 15. `/dashboard/support/new` 🆕
Form: category select, subject, message (textarea with character count), attachments (≤ 3), optional related reference (prefilled from query `?ref=DEP-000123`). Submit → ticket detail.

## 16. `/dashboard/support/[ticketId]` 🆕 (mobile + deep link)
Thread view (bubbles: user right crimson-tinted, support left), status pill, attachments, reply composer pinned to bottom on mobile, Close ticket action, closed tickets show "Reopen by replying".

## 17. `/dashboard/notifications` 🆕
List grouped by Today / This week / Earlier; unread dot; icon by kind; click marks read and navigates to `href`; "Mark all as read"; filter All / Unread. Infinite scroll.

## 18. `/dashboard/settings/*` 🎨 (Security) + 🆕 (Profile, Notifications as separate routes)
Tabs as routes: **Profile** (avatar initials, verified badge, name/email/country read-only after KYC, phone editable, change email = contact support), **Security** (2FA setup: generate secret → QR + manual key → verify code → show 8 one-time recovery codes once with copy/download-as-text; disable 2FA requires a current code; change password; active sessions list with sign out other sessions), **Notifications** (toggles for earnings emails and announcement emails; critical emails listed as always-on).

## 19. `/dashboard/suspended` 🆕
Full-page card: "Your account is suspended", reason if admin allowed it to be shown (admin toggle "show reason to user"), Contact support button, Sign out. No sidebar.

## 20. Auth pages (`/(auth)`) — Sign up / Sign in 🎨 + 🆕
- **Sign up** 🎨: first/last name, email, country, phone, password with strength meter (zxcvbn-lite rules: ≥ 12 chars, 3 of 4 classes), referral code (prefilled from cookie), terms checkbox. → `/verify-email`.
- **Verify email** 🆕: 6-digit OTP boxes, resend (60 s cooldown), change email link. On success → `/dashboard/verification`.
- **Sign in** 🎨: email + password, keep me signed in, forgot link, phishing notice. If 2FA → `/two-factor`.
- **Two-factor** 🆕: 6-digit code or "Use a recovery code" toggle.
- **Forgot password** 🆕: email → OTP sent. **Reset password** 🆕: OTP + new password + confirm.
- All auth pages use the split layout (animated converging lines panel left, form right; panel collapses to a short header on mobile).

## 21. Errors
- `not-found.tsx` 🆕: branded 404 with the converging-lines motif, "Back to dashboard"/"Back home".
- `error.tsx` 🆕: friendly message, retry button, support link, error digest shown small.
