# Progress

## 2026-12-16 — Phase 0: Foundation ✅
- Docs moved to `/docs`; `PLAN.md` and `DECISIONS.md` (D1–D22) written.
- Next.js 16.5 + TS strict + Tailwind 4 + shadcn/ui (Radix, 29 primitives) + all stack deps installed.
- Convex dev deployment connected. Env set: `SITE_URL`, `EMAIL_FROM`, `EMAIL_REPLY_TO`, `JWT_PRIVATE_KEY`, `JWKS`, `TOTP_ENCRYPTION_KEY`, `EMAIL_UNSUB_SECRET`, `TURNSTILE_SECRET_KEY` (Cloudflare always-pass test key).
- `convex/schema.ts` (03 §1 + D19), `convex.config.ts` (rate-limiter, typed env), Convex Auth v1 with Password + 6-digit email OTP + OTP reset + Turnstile on sign-up/sign-in/reset (D17) + custom user creation (D18).
- `convex/lib`: errors, money, refs, audit, ledger (+ verifyLedger), schedule, auth guards, settings, notify, rateLimit, turnstile, password, users, validators.
- Emails: React Email layout + `auth.verify`, `auth.reset`, `account.welcome`; `emails/send.ts` node action → Resend; every send recorded in `emailDeliveries`.
- Front end: design tokens (`globals.css`, D15), Sora/Inter/JetBrains Mono, toaster, `proxy.ts`, auth providers (D20), `LogoMark`/`Logo`/`CoinBadge`, icons + manifest + email logo PNG.
- Tests (20): ledger (credits, non-negative, refs, verifyLedger), splits, schedule maths (daily/weekly/monthly/at-maturity, remainders, month ends, leap years, precision), plan validation, auditLogs guard.
- `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build` green.

**Waiting on owner:** `RESEND_API_KEY` and `ADMIN_EMAILS` on the Convex deployment; Resend domain verification for merivergesolutions.com; Turnstile site + secret keys for production.

## 2026-12-16 — Phase 2: Auth & onboarding ✅ (built before Phase 1, D21)
- Split auth layout + animated converging-lines panel (Auth.dc.html), mobile collapses to a header.
- Pages: `/sign-up` (strength meter, country, phone, referral from `?ref`/`mv_ref` cookie, terms), `/sign-in` (keep me signed in, phishing notice), `/verify-email` (6-box OTP, 60 s resend), `/two-factor` (TOTP or recovery code), `/forgot-password`, `/reset-password`.
- Cloudflare Turnstile on sign-up, sign-in and forgot-password, verified server-side in Convex Auth's `authorize` (D17).
- `/r/[code]` → 30-day `mv_ref` cookie → `/sign-up`.
- Server: `users.me`, `sessions.start/expire` (D10), 2FA backend (`twoFactor.ts` + `twoFactorNode.ts`: AES-GCM secrets, QR setup, 8 hashed single-use recovery codes, replay protection D23, 5 tries/15 min), OTP send limit 5/h, password-reset audit + `security.password_changed` email.
- Gating: `lib/gate.ts` used by `proxy.ts` (server) and `ClientGate` (reactive); placeholder `/dashboard`, `/dashboard/verification`, `/admin`, `/admin/account` until Phases 3/7/8.
- Emails: `security.2fa_enabled`, `security.2fa_disabled`, `security.password_changed`.
- Fixed along the way: OTP boxes truncated pasted/autofilled codes; country names caused a hydration mismatch; forms now wait for the Turnstile token.
- Tests: 42 unit/convex-test (guards matrix, account creation, referrals, admin seeding, 24 h session expiry, 2FA challenge, gates) + 8 Playwright (desktop 1440 + mobile 360): sign-up → OTP → `/dashboard/verification`, KYC redirect, protected-route redirects, generic wrong-password error, user gets 404 on `/admin`, admin → `/admin/account`.

**Next:** Phase 1 (marketing) or Phase 3 (dashboard shell, KYC, settings/2FA UI, admin KYC review).

## 2026-12-16 — Phase 3: Dashboard shell, KYC, settings, admin KYC ✅
- Shell (`components/dashboard`): sidebar per Sidebar.dc.html (locked mode before KYC, balance card, user card + sign out; admin sections with live badges), mobile header + drawer, bottom tab bar (raised Deposit; reduced set before KYC), top bar (title, reference search, notification bell popover, avatar menu), banners (maintenance, 2FA nudge dismissible 7 days).
- `/dashboard/verification` per Kyc.dc.html: stepper, form/pending/rejected states, `FileDrop` (drag-drop, browse, camera capture, progress, preview, replace/remove), sticky mobile CTA, one-time "verified" toast on approval.
- `/dashboard/notifications` (grouped, filter, mark read/all, load more), `/dashboard/settings/{profile,security,notifications}`, `/dashboard/suspended`.
- 2FA UI: QR + manual key → code → 8 recovery codes (copy/download once); disable with code (not for admins). Change password (current password required; other sessions signed out). Active sessions with revoke / revoke others.
- Admin: `/admin/kyc` queue (tabs + counts, desktop side panel with auto-advance, mobile → detail), `/admin/kyc/[id]` (history), secure document viewer (zoom/rotate, inline PDF, download), confirm dialogs, `/admin/account` with blocking 2FA setup.
- Backend: `kyc.ts`, `admin/kyc.ts`, `files.ts` + authenticated `/files/` endpoint (D27), `notifications.ts`, `account.ts`, `sessions.list/revoke/revokeOthers`, `shell.ts`, daily orphan-upload cron. Emails: `kyc.received/approved/rejected`, `admin.*` alert template.
- Tests: 54 unit/convex-test (KYC state machine, file ownership/type/single-use, private-file access, notifications ownership, profile lock, session revocation) + 12 Playwright incl. full KYC flow (allow-list, submit with uploads, admin enables 2FA via UI, reject with reason → live → resubmit → approve → live unlock) and a no-horizontal-scroll check at 360px.

**Next:** Phase 1 (marketing) or Phase 4 (wallets, deposits, referrals).

## 2026-12-17 — Phase 4: Wallets, deposits, ledger, referrals ✅
- Network registry (`convex/lib/explorers.ts`): strict address + tx-hash formats and explorer links for 9 networks.
- Admin: `/admin/wallets` (cards with active toggle, edit/delete with confirm, add form with live QR and per-network address check, inline fees & minimums table with one Save, referral % card), `/admin/wallets/new`, `/admin/wallets/[id]` (totals, pending lock notice, edit). `/admin/payments` deposits queue (counts + totals, status filters, DEP-/email search, desktop review panel), `/admin/deposits/[id]` (review, timeline, user card, internal note, ledger entries).
- Review: explorer link, private screenshot viewer, USD-to-credit prefilled with difference shown, required "funds arrived" confirmation, approve/reject confirm dialogs.
- User: `/dashboard/deposit` (Deposit.dc.html desktop; MobileDeposit.dc.html 4-step wizard with sticky CTA), approx. crypto from `/api/market` (CoinGecko, 60 s cache), `/dashboard/deposits/[id]` (status hero, timeline, details, cancel, contact support), `/dashboard/referrals` (link/code, WhatsApp/X/native share, stats, masked list).
- Money: approval posts one `deposit` ledger entry (ref = DEP-…), lifetime deposited, referral reward on the first deposited deposit only (`REF-…`, floor of bps). Emails: `deposit.received/approved/rejected`, `referral.reward`, `admin.deposit_new`.
- Tests: 69 unit/convex-test (hash single-use incl. case + cancelled edge, minimums, KYC + maintenance gates, max 5 pending, owner-only cancel, approve-once exact cents, reject no effect, referral once + rounding + suspended referrer + rate setting, wallet address/fee/pending guards, label privacy, ledger invariants) + 14 Playwright (new: admin adds wallet → referral link → referred user deposits via wizard → admin approves → live balance + referrer reward; desktop and mobile).

**Next:** Phase 5 (plans & investments) — or Phase 6 (withdrawals) / Phase 1 (marketing).

## 2026-12-17 — Phase 5: Plans & investments ✅
- Admin: `/admin/plans` (service/status filters, active-investment counts, up/down reorder D39), `/admin/plans/new` + `/admin/plans/[id]` editor with live card preview, $1,000 projection, "creates version N+1" notice, version history drawer, retire/hide/show (D38).
- User: `/dashboard/plans` (service tabs, plan cards, invest panel; bottom sheet below 1024px), `/dashboard/plans/[id]` (terms, example payout timeline, risk note), `/dashboard/investments` (tabs, summary, cards/table), `/dashboard/investments/[id]` (stats, cumulative earnings chart, schedule, auto-reinvest switch with 24 h lock, terms snapshot, related ledger, reinvest links).
- Engine (`convex/lib/engine.ts`, D40–D41): idempotent `payOne`, self-batching crons every 15 min, maturity release / auto-reinvest into latest version / fallback with reason. Admin `/admin/investments` (+ detail): filters, AUM / 7-day payouts / 30-day maturities, cancel with reason, run overdue payout (D42).
- Emails: `investment.confirmed/earning/matured/cancelled`.
- Bugs found by E2E and fixed: money field appended on focus instead of replacing (D43); duplicate input ids between the desktop panel and the mobile sheet; "1 active investment keep" grammar.
- Tests: 84 unit/convex-test (time travel for every payout frequency with exact totals, idempotent crons, reinvest into latest version, retired-plan fallback, plan edits don't change investments, admin cancel, versioning rules) + Playwright invest flow passing on desktop and mobile (full E2E suite re-run pending; stopped by low system memory).

**Next:** Phase 6 (withdrawals).

## 2026-12-17 — Phase 6: Withdrawals ✅
- User: `/dashboard/withdraw` per Withdraw.dc.html (withdrawable / locked principal with next release / pending cards, coin & network, amount with Max, `AddressInput` with paste + network check, live fee / minimum / you'll-receive quote, 6-box 2FA code when required, "Set up 2FA" card when the admin requires it, confirm dialog with emphasised address ends, history aside); `/dashboard/withdrawals/[id]` (status hero, timeline, details, payout hash + explorer, cancel, contact support).
- Admin: Withdrawals tab in `/admin/payments` (status filters, WDR-/email search, desktop review panel) and `/admin/withdrawals/[id]` — net to send with copy, emphasised destination with copy, first-time-address and account-age hints, payout-hash check per network, Reject & refund / Mark as sent with confirm dialogs, internal note, hold split, ledger entries.
- Money (D44–D46): hold earnings first then available; complete reduces pending only and adds lifetime withdrawn; reject/cancel return the full amount to available; max 3 pending; 5 requests/hour; maintenance + KYC gates. Emails: `withdrawal.requested/completed/rejected/cancelled`, `admin.withdrawal_new`.
- Tests: 92 unit/convex-test (+8 withdrawal: split, minimum/fee/address/balance/pending cap, 2FA required by user or setting, setup-required, KYC + maintenance gates, complete/reject/cancel balances, owner-only, quote) + Playwright: user enables 2FA via UI → withdraws with a fresh TOTP → admin marks sent with hash → user sees Completed live (desktop + mobile).

**Next:** Phase 7 (dashboard home, transactions, charts).

## 2026-12-17 — Phase 7: Dashboard home, transactions, charts ✅
- `/dashboard` per Dash.dc.html (≥ 1024px): greeting, 4 KPI cards with 30-day sparklines (total with month change, available, invested + active plans, lifetime earnings + this month), portfolio area chart with 7D/1M/3M/1Y/ALL and dashed "invested" line, allocation donut with legend list (D47), monthly earnings bars (current month highlighted), active investments with progress, recent transactions, quick actions, invite card. Below 1024px per MobileDash.dc.html: balance hero with mini chart and buckets, 4 round actions, swipeable active plans, recent activity, then the charts.
- `/dashboard/transactions` per Transactions.dc.html: summary cards (deposited / withdrawn / earnings / pending), type tabs, period select, reference search (`?q=`, also fed by the top-bar search), desktop table / mobile list, numbered pages (D48). `/dashboard/transactions/[entryId]`: signed amount, status, reference, description (user-facing note only for adjustments), balance effect before → change → after per bucket, links to the deposit / withdrawal / investment, "Report a problem".
- Backend: `convex/lib/feed.ts` (merged ledger + uncredited deposits, one row per withdrawal), `transactions.feed/get`, `dashboard.home` (balances, daily series from $0 — D49, allocation, monthly earnings, top 4 active, recent, referral).
- Charts: `PortfolioAreaChart`, `AllocationDonut`, `EarningsBars`, `Sparkline` (custom tooltip card, reduced-motion aware).
- Tests: 95 unit/convex-test (+3: home balances / series / allocation / monthly earnings; feed merge, filters, period, search, summary; entry before → after and owner-only) + Playwright home + transactions + entry detail, with a 360px no-horizontal-scroll check (desktop + mobile).

**Next:** Phase 8 (admin users, ledger, overview, settings).

## 2026-12-17 — Phase 8: Admin users, ledger, overview, settings ✅
- `/admin` per AdminOverview.dc.html: queue cards (pending KYC with oldest, deposits and withdrawals with $ totals, open tickets), five KPI cards (users, deposited, withdrawn, earnings, AUM, each with this week/month), money in vs out bars, invested-by-service donut, sign-ups vs KYC approvals, "waiting for action" (oldest 10 across queues), 14/30/90-day range (D50).
- `/admin/users` per AdminUsers.dc.html: filter chips with counts, search, table, quick-view panel with the adjust-balance form at ≥ 1280px (D52). `/admin/users/[id]`: header (KYC/role/status, ref, country, phone, joined, last seen, referral code, referred by, 2FA), actions (adjust balance drawer, edit profile, reset 2FA, promote with typed email, suspend with optional visible reason / unsuspend), tabs: overview (8 balance cards, portfolio chart, recent ledger), KYC (submissions + review panel), investments, deposits, withdrawals, ledger, referrals, support, emails.
- `/admin/transactions` global ledger (ref search, type, date range, amount range, totals for the filter) and `/admin/transactions/[id]` (before → after, source links, adjustment reason + admin; the audit log itself stays unexposed).
- `/admin/settings`: referrals, security, maintenance (confirm on toggle), deposit review time, notifications, marketing, contact, company register; one Save per card, audited with a before/after diff.
- Crons: platform totals hourly, daily snapshots nightly (back-fills 90 days). Emails: `balance.adjusted`, `account.suspended`, `account.reactivated`.
- Safety (D51): no self-adjust / self-suspend / self-reset / self-promote; promotion only for empty accounts.
- Not yet: the profile's "Send email" action arrives with the email composer in Phase 9.
- Tests: 105 unit/convex-test (+10: reason ≥ 10, adjustment + ledger + audit before/after, user views never show the reason, debit floor, earnings bucket, notify off, self/admin guards, suspend/unsuspend, reset 2FA, promote rules, list/filters, settings validation + audit diff, overview reconciles with balances before/after a refresh + snapshots, global ledger filters/totals) + Playwright admin flow on desktop and mobile, with a 360px overflow check on four admin pages.

**Next:** Phase 9 (support + admin emails).

## 2026-12-17 — Phase 9: Support & admin emails ✅
- User support per Support.dc.html: `/dashboard/support` (tickets list + conversation on desktop; list → `/dashboard/support/[id]` on mobile, with the reply composer pinned at the bottom), `/dashboard/support/new` (category, subject, message with count, up to 3 attachments, related reference prefilled from `?ref=`; category from the reference or `?category=`). Bubbles, attachments opened through the private file endpoint, close / reopen by replying, unread dots, contact channels card (D53). Suspended users keep support.
- Admin support: `/admin/support` inbox (Open / Answered / Closed / High priority with counts, search by T-number or email, unread dots) and `/admin/support/[id]` (thread, status + priority selects, reply with attachments, customer card with KYC, balances, recent deposits/withdrawals, Send email).
- Admin emails: `/admin/emails` list (audience badge, status with sending progress, counters), `/admin/emails/new` composer (single user picker / all / segment with live recipient count, subject with merge-field picker, preheader, TipTap editor limited to supported formatting, optional https button, live preview rendered by the real email layout in a sandboxed iframe with desktop/mobile widths; save draft, send test to me, schedule in Lagos time, send now with confirm), `/admin/emails/[id]` (stats, progress, recipients by status, preview, edit / duplicate / cancel). "Send email" on the user profile and ticket card.
- Backend: `support.ts`, `admin/support.ts`, `admin/emails.ts` + `admin/emailsNode.ts` (render, test, batched dispatch), 5-minute scheduled-send cron, `emails/lib/tiptapToEmail.tsx` with escaped merge fields, unsubscribe HMAC + HTTP action + `/unsubscribe` page + `/api/unsubscribe` one-click (D54). Emails: `support.reply`, `admin.direct`, `admin.campaign` (`admin.ticket_new` uses the admin alert layout).
- Tests: 112 unit/convex-test (+7: ticket round trip with notification + email, reopen, owner-only, suspended users, priority/status audits, attachment rules; direct email notification + always delivered; broadcast skips opted-out users with matching counters and one broadcast at a time; https CTA and schedule ≥ 5 min + cron; HMAC valid/tampered via the HTTP endpoint) + gate test for suspended support access + Playwright support/email round trip on desktop and mobile with 360px overflow checks.

**Next:** Phase 1 (marketing site, incl. Turnstile on contact/newsletter), then Phase 10 (hardening).

## 2026-12-17 — Phase 1: Marketing site ✅
- Pages per Main/About/Services/Markets/Help/Legal.dc.html: `/` (hero with converging lines, floating cards and live BTC price, live crypto ticker, security notice, about + contact card, five markets, services, EV band, three steps, trust grid, exchanges marquee, support/FAQ cards; activity feed and testimonials only when real), `/about`, `/services` (market tabs with illustrative trend), `/markets` (TradingView chart with symbol switch, 24h heat tiles, quotes per category, exchanges), `/help` (FAQ search + accordion, contact channels from settings, contact form), `/legal` (company register from settings, document reader) and `/legal/[doc]` (printable). Shared nav (mobile sheet) and footer (CTA card, newsletter, company block from settings). Copy in `content/*.ts`; legal text in `content/legal/*.mdx`.
- Motion (`components/motion` + globals.css): Reveal (CSS scroll timelines + IntersectionObserver fallback), DrawPath classes, Marquee, Float, Pulse, LiftCard, MagneticButton, CountUp, hero intro; all off under reduced motion (D60).
- Backend: `public.settings`, `public.activityFeed` (anonymised, off by default), `public.submitContact` and `public.subscribeNewsletter` (Turnstile + rate limits, admin email alert) (D58). Tawk.to loads only when `NEXT_PUBLIC_TAWK_PROPERTY_ID` is set.
- SEO: per-page metadata + canonicals, generated OG image, `sitemap.xml`, `robots.txt` (disallow /dashboard, /admin, /api/). Production build: marketing pages are static (5-minute ISR).
- New colour tokens for the light sections, EV band and CTA card (globals.css).
- Owner before launch: legal text review (D61), confirm business claims in `content/*.ts`, add certificates/register URL, Tawk property ID, About milestone dates, settings (contact + company register).
- Tests: 115 unit/convex-test (+3: public settings fields, activity feed off → masked/rounded, contact validation + per-email limit + admin alert, newsletter idempotent) + Playwright marketing suite on desktop and mobile (all 7 pages render with footer and no horizontal scroll at 360px, FAQ search, contact form via Turnstile, newsletter, mobile menu, reduced motion).

**Next:** Phase 10 (hardening & launch).
