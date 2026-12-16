# 06 — Admin (`/admin/*`)

Legend: 🎨 in the design canvas · 🆕 not in the canvas (build from the design system).

## 0. Shell 🎨
Same structure as the user dashboard with the **ADMIN** badge next to the logo. Sidebar sections:
- **Operations:** Overview, KYC reviews (badge = pending), Deposits & withdrawals (badge = pending total), Support tickets (badge = open)
- **Customers:** Users, Investments, Transactions
- **Configuration:** Plans, Wallets & fees, Emails, Settings
- Bottom: admin card → Account (own profile + 2FA), Sign out.

Mobile: drawer sidebar; no bottom tab bar (admins mostly on desktop) but every page must still work at 360px — tables scroll horizontally inside their card, detail panels stack under lists, and on mobile list → detail navigates to the detail route instead of a side panel.

All admin tables: search, filters, sort by date, cursor pagination (25), row click → detail route, sticky header, empty state, skeletons. Every destructive or money action opens a confirm dialog summarising exactly what will happen.

**Admin must have 2FA enabled** — first visit to `/admin` without 2FA redirects to `/admin/account` with a blocking setup card.

---

## 1. `/admin` — Overview 🎨
- Queue cards (pending KYC, pending deposits with total $, pending withdrawals with total $, open tickets) → their queues.
- KPI cards: total users (+ this week), total deposited (+ this month), total withdrawn, earnings credited, AUM.
- `BarChart` money in vs out (14 days, grouped bars), `PieChart` invested by service, `LineChart` sign-ups vs KYC approved (14 days).
- "Waiting for action" list (oldest first, mixed types) → detail routes.
- Range switch for charts: 14d / 30d / 90d.

## 2. `/admin/users` — Users 🎨
- Filter chips: All, KYC pending, KYC approved, Active investors, Suspended, Admins. Search by name/email/ref.
- Table: user (avatar initials, name, email), ref, KYC pill, available, invested, joined, last seen, status.
- Desktop design shows a detail side panel with balance adjust — implement it as a **quick-view panel** on row select (desktop ≥ 1280px) with a "Open full profile" button; the canonical page is below.

## 3. `/admin/users/[userId]` 🆕 — User details
Header: avatar, name, email, ref, country, phone, joined, last seen, KYC pill, status pill, referral code, referred by (link). Header actions: Send email (opens composer with this user preselected), Adjust balance, Suspend/Unsuspend, Reset 2FA, Promote to admin (super-confirm: type the user's email).

Tabs:
- **Overview:** balance cards (available, earnings, invested, pending withdrawal, lifetime deposited/withdrawn/earnings/referral); mini portfolio `AreaChart`; active investments summary; recent ledger 10.
- **KYC:** current + past submissions with document viewer (zoom/rotate image viewer, PDF inline via `<object>` with download fallback), approve/reject inline if pending.
- **Investments:** table → admin investment detail.
- **Deposits / Withdrawals:** tables → detail.
- **Ledger:** full ledger with before/after balances.
- **Referrals:** who they referred, rewards.
- **Support:** their tickets.
- **Emails:** deliveries sent to this user (template/campaign, date, status).
- **Adjust balance** (drawer, 🎨 form): bucket (Available | Earnings), Credit/Debit segmented control, amount, **reason (required, internal)**, user-facing note (optional, shown in their transaction list), "Notify user" checkbox (default on). Shows current bucket value and the value after. Confirm dialog. Footnote: "Recorded to the backend audit trail with your admin ID, the reason and before/after balances."

## 4. `/admin/kyc` — KYC reviews 🎨
Queue tabs Pending / Approved / Rejected with counts; list (avatar, name, doc types, waiting time). Desktop: selecting shows the review panel (🎨): applicant info, facts grid, three document tiles (click → full viewer), checklist (UI-only aid), rejection reason textarea, Reject / **Approve & unlock dashboard**. After action, auto-advance to next pending.

## 5. `/admin/kyc/[submissionId]` 🆕
Full-page version of the review panel (used on mobile and from links), plus submission history for that user and a link to the user profile.

## 6. `/admin/payments` — Deposits & withdrawals 🎨
- Tabs Deposits | Withdrawals with pending counts; status filter (Pending, Approved/Completed, Rejected, Cancelled); search by ref, user, hash.
- Queue table + review panel (🎨) on desktop; row click → detail route on mobile.
- **Deposit review:** coin/network, claimed amount, user's tx hash (copy, explorer link), wallet sent to, screenshot viewer, **USD to credit** (prefilled, editable, shows difference vs claimed), required checkbox "I confirmed these funds arrived in the company wallet", Reject (reason dialog) / **Approve & credit**.
- **Withdrawal review:** coin/network, requested, fee, **net to send** (big, with copy), destination address (copy; show first/last 6 chars emphasised), user's withdrawable + history hints (first withdrawal to this address? account age), payout hash input, Reject & refund (reason) / **Mark as sent**.

## 7. `/admin/deposits/[depositId]` 🆕 and `/admin/withdrawals/[withdrawalId]` 🆕
Full detail: status hero + timeline, all fields, user card (link), the same action area if pending, internal admin note (editable, internal only), related ledger entries, emails sent for this item.

## 8. `/admin/investments` 🆕
Filters: status (active/matured/reinvested/cancelled), service, plan, maturing within 7/30 days. Table: ref, user, plan, principal, rate, earned/expected, next payout, maturity, auto-reinvest, status. Summary: AUM, payouts due next 7 days (sum), maturities next 30 days (sum).

## 9. `/admin/investments/[investmentId]` 🆕
Same layout as the user investment detail + user card + admin actions: **Cancel investment** (reason, confirm; releases principal), "Run due payout now" (only if overdue — calls the same internal function), audit-safe.

## 10. `/admin/transactions` 🆕 — Global ledger
All `ledgerEntries` across users. Filters: type, date range, user, amount range; search ref. Columns: time, ref, user, type, description, Δ available, Δ earnings, Δ invested, Δ pending, created by (admin name for adjustments). Totals row for the current filter.

## 11. `/admin/transactions/[entryId]` 🆕
Entry detail with before/after balances, links to source object, user, and (for adjustments) the internal reason and admin who made it (from the `adjustments` table — this is admin-visible; the **audit log** itself still isn't exposed).

## 12. `/admin/plans` 🎨 · `/admin/plans/new` 🆕 · `/admin/plans/[planId]` 🎨
- List table (🎨): plan, service dot, rate, term, payouts, active investments count, status; filters by service and status; drag handle to reorder within a service (updates `sortOrder`).
- Editor (🎨 form + live card preview): service, tier, name, rate % (stored as bps), rate period, term value + unit, min/max, payout frequency, description, Popular, Allow auto-reinvest, Active. Live preview card = the user-facing card component. Below the form: **projection helper** — "On $1,000: earnings per payout, payouts, total" using `lib/schedule.ts`. Validation messages from §8 of business logic.
- On save of maths fields: notice "This creates version N+1. 318 active investments keep version N." Version history drawer (who/when/what changed).
- Retire / Hide / Show actions with confirm.

## 13. `/admin/wallets` 🎨 · `/admin/wallets/new` 🆕 · `/admin/wallets/[walletId]` 🆕
- Wallet cards (🎨): coin badge, network, address, active toggle, deposit count, Edit, Delete.
- Add/edit form: coin, network (select with networkKey), address (validated), label, min deposit, min withdrawal, withdrawal fee, withdrawals enabled, sort order. QR preview generated live.
- Fees & minimums table (🎨) — inline editable with a single Save.
- Delete: blocked with explanation if pending deposits exist.
- Wallet detail page: config + deposits received to this wallet (table) + totals.

## 14. `/admin/support` 🆕 · `/admin/support/[ticketId]` 🆕
- Inbox: filters (Open, Answered, Closed, High priority), search, list with unread dot, user, subject, category, last message time.
- Thread view (same bubble UI as user side, roles swapped), user context card on the right (KYC, balances, recent deposits/withdrawals with links), priority select, status select, reply composer with saved replies (simple list in settings — optional v1.1), attachments viewer.

## 15. `/admin/emails` 🆕 — Email messaging
- **List:** campaigns table — subject, audience (badge: "Ada Okafor" / "All users" / "Active investors"), status pill (Draft, Scheduled, Sending with progress, Sent, Failed, Cancelled), recipients, sent/failed/skipped, scheduled/sent time, created by. "New email" button.
- **`/admin/emails/new` composer:**
  - Step 1 **Audience:** segmented control — Single user (combobox search by name/email/ref) · All users · Segment (KYC approved, KYC pending, Active investors, No deposits yet). Live recipient count from `previewRecipients`. Note: "Users who opted out of announcements are skipped for broadcasts."
  - Step 2 **Content:** subject (with merge-field picker `{{firstName}}`), preheader, rich-text editor (TipTap: H2, H3, bold, italic, link, bullet/numbered list, divider), optional CTA button (label + https URL).
  - Right side: **live preview** rendered with the real React Email layout in an iframe, desktop/mobile toggle, sample merge data.
  - Actions: Save draft · Send test to me · Schedule (date-time picker, Africa/Lagos shown, stored UTC) · **Send now** (confirm dialog with recipient count).
- **`/admin/emails/[campaignId]`:** summary stats, rendered preview, recipients table (name, email, status, error) with filter by status, cancel (if scheduled), duplicate as new draft.
- Shortcut: "Send email" on a user profile opens the composer with Single user preselected.

## 16. `/admin/settings` 🆕
Sections (each its own card with Save):
- **Referrals:** referral % (number input → bps).
- **Security:** require 2FA for withdrawals.
- **Maintenance:** toggle + message (shown as a banner; blocks user money mutations).
- **Contact details:** phone, email, WhatsApp, Telegram, office address (used across the marketing site, footer, Help page, emails).
- **Company register:** legal name, RC number, jurisdiction, incorporation date, regulator, licence number (Legal page + footer).
- **Notifications:** admin notification email.
- **Marketing:** show live activity feed on homepage (off by default).

## 17. `/admin/account` 🆕
Admin's own profile, password change, 2FA setup (required), active sessions.
