# 11 — Build Plan

Work phase by phase. Each phase ends with: lint + typecheck + tests green, a short note in `docs/PROGRESS.md`, and a commit. Don't start a phase until the previous one's acceptance criteria pass.

---

## Phase 0 — Foundation
- [ ] Next.js app (App Router, TS strict, pnpm), Tailwind, shadcn/ui init (dark), Framer Motion, lucide, sonner, react-hook-form, zod, date-fns, Recharts, TanStack Table.
- [ ] `next/font`: Sora, Inter, JetBrains Mono. Tokens from `08-design-system.md` in `globals.css` + Tailwind theme.
- [ ] Convex init, `schema.ts` from `03-data-model.md`, Convex Auth (Password + ResendOTP + ResendOTPPasswordReset), middleware.
- [ ] `convex/lib`: `auth.ts` guards, `money.ts`, `refs.ts`, `errors.ts`, `audit.ts`, `ledger.ts`, `notify.ts`, `schedule.ts` (+ shared `lib/schedule.ts` for client).
- [ ] Brand components: `LogoMark`, `Logo`, `CoinBadge`; app icons + manifest.
- [ ] Vitest + convex-test + Playwright configured. ESLint rule/test guarding `auditLogs`.
- **Accept:** `pnpm dev` runs; schema deploys; ledger + schedule unit tests pass (incl. last-payout remainder, month terms, non-negative buckets).

## Phase 1 — Marketing site
- [ ] Motion components (`07 §3`).
- [ ] Nav, Footer (CTA card), Tawk widget, `settings.public`.
- [ ] Pages: Home, About, Services, Markets, Help (FAQ + contact form → `contactMessages`), Legal + `/legal/[doc]` (MDX), sitemap/robots/OG.
- [ ] `/api/market` cached prices; ticker marquee.
- [ ] Activity feed + testimonials components gated (hidden by default).
- **Accept:** matches canvas at 1440 and works at 360; Lighthouse mobile ≥ 90 performance, 100 accessibility on Home; reduced-motion respected.

## Phase 2 — Auth & onboarding
- [ ] Sign up (referral cookie/code), verify email, sign in, forgot/reset, two-factor challenge, split auth layout.
- [ ] `ADMIN_EMAILS` promotion on first sign-in; user defaults (role user, status active, kyc not_submitted, referral code, public ref, balances row, email prefs).
- [ ] `/r/[code]` route.
- [ ] Emails: `auth.verify`, `auth.reset`, `account.welcome` with the shared Layout.
- **Accept:** Playwright: sign up → OTP → lands on `/dashboard/verification`; protected routes redirect correctly; admin email lands on `/admin`.

## Phase 3 — Dashboard shell & KYC
- [ ] Sidebar, mobile drawer, top bar, bottom tab bar, notification bell + `/dashboard/notifications`, banners.
- [ ] Gating logic in dashboard layout + `requireApprovedUser` on the server.
- [ ] `/dashboard/verification` (all states) with `FileDrop`.
- [ ] Admin shell + `/admin/kyc`, `/admin/kyc/[id]` with document viewer; approve/reject.
- [ ] Settings: profile, security (2FA setup + recovery codes, password, sessions), notification prefs. `/admin/account` with mandatory 2FA.
- [ ] `/dashboard/suspended`.
- [ ] Emails: kyc.*, security.*.
- **Accept:** unapproved user can open only allowed routes (UI and server); approve unlocks instantly (reactive); reject shows reason and allows resubmit.

## Phase 4 — Wallets, deposits, ledger
- [ ] `/admin/wallets` (+ new/edit/detail), fees table, validation.
- [ ] `/dashboard/deposit` wizard, `/dashboard/deposits/[id]`, cancel.
- [ ] `/admin/payments` deposits tab + `/admin/deposits/[id]` approve/reject.
- [ ] Referral reward on first deposit; `/dashboard/referrals`.
- [ ] Emails: deposit.*, referral.reward, admin alerts.
- **Accept:** tests — duplicate hash rejected; approve credits exact cents once; reject has no balance effect; referral paid once only on first deposited deposit.

## Phase 5 — Plans & investments
- [ ] `/admin/plans` list/new/edit with versioning, live preview, projection helper, reorder, status.
- [ ] `/dashboard/plans`, `/dashboard/plans/[id]`, invest panel/sheet, confirm flow.
- [ ] `/dashboard/investments`, `/dashboard/investments/[id]` with payout schedule + chart, auto-reinvest toggle.
- [ ] Crons: payouts, maturities (release / reinvest / fallback), idempotency.
- [ ] `/admin/investments`, `/admin/investments/[id]`, cancel.
- [ ] Emails: investment.*.
- **Accept:** time-travel tests (fake `Date.now`) for daily/weekly/monthly/at-maturity plans; total paid == expected exactly; maturity releases or reinvests; editing a plan doesn't change existing investments.

## Phase 6 — Withdrawals
- [ ] `/dashboard/withdraw` (quote, 2FA OTP), `/dashboard/withdrawals/[id]`, cancel.
- [ ] `/admin/payments` withdrawals tab + `/admin/withdrawals/[id]` complete/reject.
- [ ] Emails: withdrawal.*.
- **Accept:** hold splits earnings-first; complete reduces pending only; reject/cancel returns to available; cannot exceed withdrawable; 2FA enforced when required.

## Phase 7 — Dashboard home, transactions, charts
- [ ] `dashboard.home` query + Recharts components (portfolio area with ranges, allocation donut, earnings bars, sparklines).
- [ ] `/dashboard/transactions` unified feed + `/dashboard/transactions/[id]`.
- [ ] Mobile home layout (balance hero, quick actions, horizontal plans).
- **Accept:** charts correct for a seeded demo user; feed shows pending deposits/withdrawals alongside ledger entries; pages work at 360px.

## Phase 8 — Admin users, ledger, overview
- [ ] `/admin/users` (+ quick-view panel), `/admin/users/[id]` all tabs, adjust balance drawer, suspend/unsuspend, reset 2FA, promote.
- [ ] `/admin/transactions` + detail.
- [ ] `/admin` overview with queues, KPIs, charts, waiting list; daily snapshot cron.
- [ ] `/admin/settings`.
- **Accept:** adjustment requires reason, writes `adjustments` + ledger + audit with before/after; user sees only the user-facing note; overview numbers reconcile with ledger totals.

## Phase 9 — Support & admin emails
- [ ] `/dashboard/support`, `/new`, `/[id]`; `/admin/support`, `/[id]` with user context card.
- [ ] `/admin/emails` list, composer (TipTap + live preview iframe), test send, schedule, send now, campaign detail with recipients; direct email from user profile; unsubscribe HTTP action; dispatch action with batching; scheduled cron.
- [ ] Emails: support.reply, admin.direct, admin.campaign.
- **Accept:** send to single user delivers + creates notification; broadcast skips opted-out users and records `skipped`; scheduled campaign fires within 5 min of its time; counters correct; every send audited.

## Phase 10 — Hardening & launch
- [ ] Rate limits (`10 §5`), security headers, CSP, `noindex` on app areas.
- [ ] Error/404 pages, empty states, skeletons everywhere.
- [ ] Accessibility pass (keyboard, focus, contrast, labels).
- [ ] Mobile QA on 360/390/414 and tablet 768/1024.
- [ ] `verifyLedger` nightly check; Convex backups.
- [ ] Seed script `pnpm seed` (settings, wallets placeholders, sample plans as **hidden**) and `SEED_DEMO=true` demo users for staging only.
- [ ] Full Playwright happy path (see CLAUDE.md) + admin path.
- **Accept:** all tests green; no horizontal scroll at 360px on any page; Lighthouse a11y 100 on Home, Dashboard, Deposit.

---

## Route checklist (everything that must exist)

**Marketing:** `/`, `/about`, `/services`, `/markets`, `/help`, `/legal`, `/legal/[doc]`, `/r/[code]`
**Auth:** `/sign-up`, `/sign-in`, `/verify-email`, `/two-factor`, `/forgot-password`, `/reset-password`
**User:** `/dashboard`, `/dashboard/verification`, `/dashboard/suspended`, `/dashboard/plans`, `/dashboard/plans/[planId]`, `/dashboard/investments`, `/dashboard/investments/[investmentId]`, `/dashboard/deposit`, `/dashboard/deposits/[depositId]`, `/dashboard/withdraw`, `/dashboard/withdrawals/[withdrawalId]`, `/dashboard/transactions`, `/dashboard/transactions/[entryId]`, `/dashboard/referrals`, `/dashboard/support`, `/dashboard/support/new`, `/dashboard/support/[ticketId]`, `/dashboard/notifications`, `/dashboard/settings/profile`, `/dashboard/settings/security`, `/dashboard/settings/notifications`
**Admin:** `/admin`, `/admin/users`, `/admin/users/[userId]`, `/admin/kyc`, `/admin/kyc/[submissionId]`, `/admin/payments`, `/admin/deposits/[depositId]`, `/admin/withdrawals/[withdrawalId]`, `/admin/investments`, `/admin/investments/[investmentId]`, `/admin/transactions`, `/admin/transactions/[entryId]`, `/admin/plans`, `/admin/plans/new`, `/admin/plans/[planId]`, `/admin/wallets`, `/admin/wallets/new`, `/admin/wallets/[walletId]`, `/admin/support`, `/admin/support/[ticketId]`, `/admin/emails`, `/admin/emails/new`, `/admin/emails/[campaignId]`, `/admin/settings`, `/admin/account`
**System:** `not-found`, `error`, `global-error`, `/unsubscribe` (Convex HTTP action), `/api/market`
