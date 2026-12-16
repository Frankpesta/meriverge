# Meriverge — End-to-end build plan

This plan turns the spec in `/docs` (01–11 + `design/`) into an ordered, testable build. It follows `11-build-plan.md` phase for phase and adds what the spec leaves implicit: exact files, function signatures, test cases, dependencies between phases, and the decisions in `DECISIONS.md`.

**Rules that apply to every phase** (from `CLAUDE.md`): money is integer cents; balances move only through `postLedgerEntry`; every admin write calls `writeAudit`; every public Convex function starts with a guard; status transitions are validated; mobile-first at 360px; match `docs/design/*.dc.html` for 🎨 pages; no hardcoded data. Each phase ends with `pnpm lint && pnpm typecheck && pnpm test` green, a note in `docs/PROGRESS.md`, and a commit.

---

## 0. What we're building (one paragraph)

One Next.js 16 app with three surfaces: an animated **marketing site** (7 pages), a **KYC-gated user dashboard** (21 routes) and an **admin back office** (25 routes), on **Convex** (DB, functions, storage, crons) with **Convex Auth** (password + email OTP + TOTP 2FA), **Resend + React Email** for ~35 transactional/admin templates, and **Recharts** for charts. Users deposit crypto to company wallets (manual admin confirmation), buy fixed-rate plans that pay earnings on a schedule via crons, and request manual crypto withdrawals. Every balance change is an append-only ledger entry; every admin action is audited to a backend-only log.

---

## 1. Doc review: findings

The spec is thorough and internally consistent. These are the gaps, conflicts with current package versions, and ambiguities found, with how each is handled (details in `DECISIONS.md`).

### Conflicts with current packages (resolved)
| Spec says | Reality (Dec 2026) | Resolution |
|---|---|---|
| Convex Auth `Password` + `ResendOTP` + `authTables` | Latest `@convex-dev/auth` 2.x is a component rewrite with link-based verification and fixed email templates | Pinned **0.0.100** (`v1-latest` tag, still maintained) — D2 |
| `middleware.ts` | Next 16 renamed it `proxy.ts` | `proxy.ts` — D3 |
| `tailwind.config.ts` | Tailwind v4 is CSS-first | Tokens in `globals.css` `@theme` — D5 |
| Framer Motion | Renamed `motion` | `motion/react` — D6 |
| Next scaffold enables `cacheComponents` | Conflicts with cookie-based auth everywhere | Disabled — D4 |

### Gaps in the spec (filled)
1. **TOTP vs mutations.** The spec verifies TOTP in a node action but calls it from `withdrawals.request` (a mutation). Mutations can't call actions → action-then-internal-mutation pattern (D7).
2. **User search** indexes `name` only; admin needs name/email/ref → `searchText` field (D8).
3. **Admin 2FA bootstrap**: `requireAdmin` requires 2FA but a new admin must reach the setup screen → scoped bypass for `/admin/account` only (D9).
4. **Session length** (24 h vs 30 days "keep me signed in") isn't supported per-session by Convex Auth v1 → `sessionFlags.expiresAt` (D10).
5. **Welcome email** on verification: Convex Auth has no "email verified" hook → fire from `afterUserCreatedOrUpdated` when `emailVerificationTime` first appears.
6. **Sign-up profile fields** (first/last name, country, phone, referral code) → Password provider `profile()` callback, validated server-side; referral resolution there.
7. **`users` table additions**: `searchText`, and `kycSubmissions` needs no change. `sessionFlags` gains `expiresAt` and `keepSignedIn`.

### Ambiguities (conservative reading taken)
- Tx-hash reuse after cancellation: only same user, only if all prior uses cancelled (D11).
- Ledger drift detected nightly: alert, never auto-fix (D14).
- Withdrawal reject/cancel returns everything to `available` (spec says so explicitly — earnings bucket is not restored).

### Launch prerequisites outside the code
- **Regulatory.** The platform advertises fixed-rate returns and describes itself as a registered investment company. Before launch the company register details, regulator, licence numbers, legal documents (`content/legal/*.mdx`) and risk warnings must be real and reviewed by counsel in each jurisdiction you market to. The code reads all of these from admin settings — nothing is hardcoded — but the content is your responsibility.
- **Resend domain** verified (SPF/DKIM/DMARC) before any email works outside test mode.
- **Tawk.to** property, **CoinGecko** key (optional), **Vercel** project.

---

## 2. Architecture at a glance

```
Browser ──► Next.js 16 (Vercel)
             ├─ proxy.ts ............ Convex Auth: redirect unauthenticated /dashboard,/admin → /sign-in
             ├─ app/(marketing) ..... RSC pages, settings.public, /api/market (CoinGecko, revalidate 60)
             ├─ app/(auth) .......... sign-up/in, verify OTP, 2FA, reset
             ├─ app/(dashboard) ..... layout gate: verified → 2FA → suspended → KYC → role
             └─ app/(admin) ......... layout gate: admin else notFound(); 2FA required
                   │ preloadQuery / useQuery / useMutation / useAction
                   ▼
           Convex Cloud
             ├─ auth.ts (Password+OTP), http.ts (auth routes, /unsubscribe)
             ├─ domain modules: users kyc wallets deposits withdrawals plans investments
             │   ledger referrals support notifications settings twoFactor transactions dashboard
             ├─ admin/* (all requireAdmin + writeAudit)
             ├─ lib/: auth ledger audit money refs errors notify schedule crypto rateLimit
             ├─ emails/send.ts ("use node": React Email render → Resend)
             ├─ crons.ts: payouts 15m · maturities 15m · campaigns 5m · orphan files daily · snapshot daily · verifyLedger nightly
             └─ components: rateLimiter
```

**Money flow invariants** (asserted in tests after every money mutation):
`available, earnings, invested, pendingWithdrawal ≥ 0` and `Σ ledger deltas per bucket == balances row`.

---

## 3. Setup sequence (who does what)

| Step | Who | Status |
|---|---|---|
| Move docs to `/docs`, scaffold Next 16 + TS strict + Tailwind 4 + ESLint, install all deps, configure scripts/tests | Claude | ✅ done |
| `npx convex dev` → log in, create project, writes `.env.local` (`CONVEX_DEPLOYMENT`, `NEXT_PUBLIC_CONVEX_URL`) | **You** | ⏳ next |
| `npx @convex-dev/auth --skip-git-check` (generates `JWT_PRIVATE_KEY`, `JWKS`, sets `SITE_URL` on the deployment) | Claude or you, after the deployment exists | |
| `npx convex env set` for `RESEND_API_KEY`/`AUTH_RESEND_KEY`, `EMAIL_FROM`, `EMAIL_REPLY_TO`, `ADMIN_EMAILS`, `TOTP_ENCRYPTION_KEY` (`openssl rand -base64 32`), `EMAIL_UNSUB_SECRET` | You (secrets) — Claude can generate the two random keys | |
| `.env.local`: `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_TAWK_*` | You | |
| Continue Phase 0 code | Claude | |

See `.env.example` for the full list.

---

## 4. Phases

Effort is relative (S ≈ half a day, M ≈ 1–2 days, L ≈ 3–5 days of focused agent work). Dependencies in brackets.

### Phase 0 — Foundation (M) [—]
**Done now:** project scaffold, dependencies, scripts, Vitest/Playwright config skeletons, folder skeleton, `.env.example`.

**After `npx convex dev`:**
1. `convex/schema.ts` exactly per `03 §1` + D8/D10 additions; `convex/convex.config.ts` mounting rate-limiter.
2. `convex/auth.ts`: `Password` provider with `verify: ResendOTP`, `reset: ResendOTPPasswordReset`, `profile()` validating sign-up fields (zod-equivalent `v` checks, password ≥ 12 chars + 3 of 4 classes + common-list). `callbacks.afterUserCreatedOrUpdated` → defaults (role, status, kycStatus, referral code, `MV-` public ref, `balances` row, emailPrefs, `ADMIN_EMAILS` promotion, `user.signup` audit, welcome email on first verification). `auth.config.ts`, `http.ts`.
3. `convex/lib/`:
   - `errors.ts` — `fail(code, message)` throwing `ConvexError`; code union from `04 §17`.
   - `auth.ts` — `requireUser({ allowSuspended? })`, `requireApprovedUser`, `requireAdmin({ allowTwoFactorSetup? })`, `assertNotMaintenance`, session-flag checks (2FA, expiry).
   - `money.ts` — `assertCents`, `addCents`, `pctOfCents(bps)`; client `lib/format.ts → formatUsd`.
   - `refs.ts` — `nextRef(ctx, prefix)`, `nextPublicRef`, `nextTicketNumber` (from 1001).
   - `audit.ts` — `writeAudit` (internal insert only).
   - `ledger.ts` — `postLedgerEntry`, `splitAvailableFirst`, `splitEarningsFirst`, internal `verifyLedger(userId)`.
   - `schedule.ts` — pure maths from `04 §9` (re-exported to client as `lib/schedule.ts`).
   - `notify.ts` — in-app row + scheduled email respecting categories.
4. Design tokens in `app/globals.css`; `next/font` Sora/Inter/JetBrains Mono; shadcn/ui init (dark, new-york, CSS vars mapped to `--mv-*`); base primitives (Button variants per `08 §5`, Input, Select, Dialog, Sheet, Popover, Tooltip, Switch, Checkbox, Tabs, Skeleton, sonner Toaster).
5. Brand: `LogoMark`, `Logo`, `CoinBadge`; `app/icon.svg`, `apple-icon.png`, manifest icons.
6. `ConvexAuthNextjsServerProvider` + client provider in root layout; `proxy.ts`.
7. Tests: `convex-test` harness (`convex/test.setup.ts` with `import.meta.glob`), auditLogs guard test (scans `convex/**` for public query/mutation referencing `"auditLogs"`).

**Accept:** `pnpm dev` runs; schema deploys; tests pass for: ledger non-negative enforcement, after-snapshot, ref reuse; schedule maths for daily/weekly/monthly/at-maturity incl. last-payout remainder and month-length terms (Jan 31 + 1 month, leap years).

### Phase 1 — Marketing site (L) [0]
1. `components/motion/`: `Reveal` (CSS `animation-timeline: view()` with `@supports`, Motion fallback), `Stagger`, `DrawPath`, `Marquee`, `Float`, `Pulse`, `LiftCard`, `MagneticButton`, `CountUp`, `HeroIntro`. All honour `prefers-reduced-motion`.
2. `Nav` (sticky blur, mobile sheet), `Footer` (CTA card + converging lines, newsletter → `newsletterSubscribers`), `TawkChat`.
3. `convex/settings.ts → public` query; seed default settings row.
4. Pages from `Main/About/Services/Markets/Help/Legal.dc.html`; copy in `content/*.ts`; legal docs as MDX (`@next/mdx`) at `content/legal/*.mdx`, `/legal/[doc]` print-friendly.
5. `/api/market` route (CoinGecko, `revalidate: 60`, hide prices on failure); ticker marquee; TradingView widgets lazy in-view.
6. Help contact form → `public.submitContact` (rate-limited per IP hash, emails admin). FAQ client-side search.
7. Activity feed (`public.activityFeed`, gated by `settings.showActivityFeed`) and testimonials (hidden when `content/testimonials.ts` empty). Community fund blocks **not built**.
8. SEO: per-page metadata, `next/og` OG image, `sitemap.ts`, `robots.ts` (disallow `/dashboard`, `/admin`).

**Accept:** visual match at 1440, no horizontal scroll at 360, Lighthouse mobile ≥ 90 perf / 100 a11y on Home, reduced motion respected.

### Phase 2 — Auth & onboarding (M) [0]
1. `(auth)/layout.tsx`: split layout, animated converging-lines panel (collapses to header on mobile) per `Auth.dc.html`.
2. Pages: sign-up (strength meter, country select, referral prefilled from `mv_ref` cookie), verify-email (6-box `OtpInput`, 60 s resend cooldown), sign-in (keep me signed in → `sessionFlags`), two-factor (code or recovery code), forgot/reset password.
3. `/r/[code]` route handler: set 30-day `mv_ref` cookie, redirect `/sign-up`.
4. React Email `Layout` + `auth.verify`, `auth.reset`, `account.welcome`; custom `sendVerificationRequest` renders them.
5. Rate limits: sign-in 10/15 min per email, OTP send 5/h.

**Accept (Playwright):** sign up → OTP → lands on `/dashboard/verification`; protected routes redirect; `ADMIN_EMAILS` account lands on `/admin` (→ `/admin/account` until 2FA set).

### Phase 3 — Dashboard shell, KYC, settings, 2FA (L) [2]
1. Shell: `Sidebar` (locked mode for unverified), `MobileDrawer`, `Topbar` (search, `NotificationBell` popover, `UserMenu`), `BottomTabBar` (raised Deposit, reduced set when unverified), banners (maintenance, 2FA nudge 7-day dismiss).
2. Dashboard layout gate in order: verified → 2FA → suspended → KYC allow-list → admin redirect. Server guards mirror it.
3. `convex/notifications.ts` + `/dashboard/notifications`.
4. KYC: `kyc.generateUploadUrl`, `kyc.submit`, `kyc.mySubmission` (booleans only, no storage ids); `FileDrop` (drag/drop, camera capture, progress, client type/size checks); `/dashboard/verification` all states per `Kyc.dc.html`.
5. Admin shell (`mode="admin"`, badge counts) + `/admin/kyc` queue + review panel, `/admin/kyc/[id]` with document viewer (zoom/rotate; PDF via `<object>`), approve/reject, auto-advance.
6. `convex/twoFactor.ts` (node): `beginSetup` (QR via `qrcode`), `confirmSetup` (returns 8 recovery codes once), `disable` (needs code), `verifySession` (sets `sessionFlags.twoFactorVerifiedAt`), recovery-code path; 5 tries / 15 min.
7. Settings routes: profile (read-only after KYC except phone), security (2FA, change password, sessions list + revoke others), notifications prefs. `/admin/account` with blocking 2FA setup.
8. `/dashboard/suspended`.
9. Emails: `kyc.*`, `security.*`, `admin.kyc_new`.

**Tests:** `kyc.submit` (file validation, duplicate pending, passport back optional), `admin.kyc.approve/reject` (state machine, reason ≥ 10), guard matrix (unapproved user calling every gated function → `KYC_REQUIRED`).
**Accept:** unapproved user reaches only allowed routes (UI + server); approval unlocks reactively; rejection shows reason and allows resubmit.

### Phase 4 — Wallets, deposits, referrals (L) [3]
1. `lib/explorers.ts` (network → address regex + explorer URL templates, fixed map).
2. `admin/wallets.ts` create/update/toggle/soft-delete with guards (pending deposits block delete & address change); `/admin/wallets` cards + inline fees table, `/new`, `/[id]` (QR preview, deposits to wallet).
3. `deposits.ts`: `create` (D11, rate limits), `cancel`, `mine`, `get`; `/dashboard/deposit` (desktop 4 cards / mobile wizard per `Deposit` + `MobileDeposit`), `/dashboard/deposits/[id]`.
4. `admin/payments.ts`: deposit queue + `approve` (credited cents, `confirmed: true`) / `reject`; `/admin/payments` deposits tab, `/admin/deposits/[id]`.
5. `referrals.ts`: reward on first deposited deposit (inside approve mutation); `/dashboard/referrals` (masked names, share buttons).
6. Emails: `deposit.*`, `referral.reward`, `admin.deposit_new`.

**Tests:** duplicate hash (all statuses, D11 edge), approve credits exact cents once, double-approve → `INVALID_STATE`, reject no balance effect, referral once only, not for suspended referrer, rounding with odd cents.

### Phase 5 — Plans & investments (L) [4]
1. `admin/plans.ts`: create/update (version-on-maths-change, in-place cosmetic), setStatus, reorder; validation per `04 §8`.
2. `/admin/plans` (drag reorder), `/new`, `/[planId]` (live `PlanCard` preview, projection helper, version history drawer).
3. `plans.listActive`, `plans.get`; `/dashboard/plans` (+ `MobilePlans` sheet), `/dashboard/plans/[planId]` with payout timeline.
4. `investments.create`, `setAutoReinvest`, `mine`, `get` (with payouts + related ledger).
5. Crons: `processDuePayouts` → `payOne` (idempotent by payout index, self-rescheduling batches), `processMaturities` (release / reinvest / fallback with reason).
6. `/dashboard/investments`, `/dashboard/investments/[id]` (cumulative earnings chart actual vs projected, schedule table).
7. `admin/investments.ts` list/get/cancel/runDuePayoutNow; `/admin/investments`, `/[id]`.
8. Emails: `investment.*`.

**Tests (time-travel with fake timers):** each payout frequency pays exactly `expectedTotal`; duplicate `payOne` is a no-op; maturity release; auto-reinvest into latest version; retired plan → release + notice; out-of-range principal → release; plan edit doesn't change existing investments; admin cancel keeps paid earnings.

### Phase 6 — Withdrawals (M) [4, 3 (2FA)]
1. `withdrawals.quote` (query), `withdrawals.request` (action → TOTP → internal mutation; D7), `cancel`, `mine`, `get`.
2. `/dashboard/withdraw` per `Withdraw.dc.html` (quote, `AddressInput`, OTP boxes, confirm dialog with highlighted address ends), `/dashboard/withdrawals/[id]`.
3. Admin withdrawals tab + `complete` (payout hash) / `reject`; `/admin/withdrawals/[id]` (first-time-address and account-age hints).
4. Emails: `withdrawal.*`, `admin.withdrawal_new`.

**Tests:** earnings-first hold split, complete reduces pending only + lifetime withdrawn, reject/cancel → available, can't exceed withdrawable, `amount > fee`, 2FA required when user has it or setting on, `TWO_FACTOR_SETUP_REQUIRED`, max 3 pending.

### Phase 7 — Dashboard home, transactions, charts (M) [5, 6]
1. `components/charts/`: `PortfolioAreaChart`, `AllocationDonut`, `EarningsBars`, `Sparkline` (reduced-motion aware) — follow the `dataviz` guidance and the SVG references in `Dash.dc.html`.
2. `dashboard.home` query (balances, daily series from ledger `after` snapshots, allocation, top-4 investments, recent 5, referral code).
3. `/dashboard` desktop per `Dash.dc.html`, mobile per `MobileDash.dc.html`.
4. `transactions.feed` (merged ledger + pending/rejected deposits & withdrawals, unified row shape, type/period/ref filters, paginated) and `transactions.get`; `/dashboard/transactions`, `/[entryId]` (before→after table).
5. Seed script with `SEED_DEMO=true` demo user to verify charts.

### Phase 8 — Admin users, ledger, overview, settings (L) [5, 6]
1. `admin/users.ts`: list (filters + search), get (all tabs' data), `adjustBalance` (`BalanceAdjustDrawer`), suspend/unsuspend (+ reason visibility), resetTwoFactor, promoteToAdmin (type email to confirm), updateProfile.
2. `/admin/users` (+ quick-view panel ≥ 1280px), `/admin/users/[id]` tabs.
3. `admin/transactions.ts` global ledger with totals; `/admin/transactions`, `/[id]` (adjustment reason visible to admin).
4. `admin/dashboard.ts` overview + `snapshotDay` cron; `/admin` per `AdminOverview.dc.html` (`MoneyInOutBars`, invested-by-service donut, `SignupsLine`).
5. `admin/settings.ts` + `/admin/settings` (all sections, bps inputs).
6. Emails: `balance.adjusted`, `account.suspended/reactivated`.

**Tests:** adjustment needs reason ≥ 10, writes adjustments + ledger + audit with before/after, debit can't go negative, user query never exposes `reason`; overview totals reconcile with ledger.

### Phase 9 — Support & admin emails (L) [3, 8]
1. `support.ts` + `admin/support.ts`; attachments (≤ 3 × 10 MB, owner/admin-only URLs); unread flags; `/dashboard/support` (+ `/new` with `?ref=` prefill, `/[id]`), `/admin/support` (+ `/[id]` with user context card).
2. `emails/lib/tiptapToEmail.tsx`, merge fields with HTML escaping.
3. `admin/emails.ts`: createDraft/updateDraft/previewRecipients/renderPreview/sendTest/sendNow/schedule/cancel/duplicate; internal `dispatch` (100/page, `resend.batch.send`, per-recipient `emailDeliveries`, skipped for opt-outs, suspended excluded), `dispatchScheduled` cron; one broadcast sending at a time.
4. `/unsubscribe` HTTP action (HMAC verify, `List-Unsubscribe` headers).
5. `/admin/emails`, `/new` (audience → content → sandboxed iframe preview desktop/mobile → test/schedule/send), `/[campaignId]` (recipients table). "Send email" shortcut from user profile.
6. Emails: `support.reply`, `admin.direct`, `admin.campaign`, `admin.ticket_new`, `admin.contact_new`.

**Tests:** direct send creates notification and always delivers; broadcast records `skipped` for opted-out; counters; scheduled fires; every send audited; HMAC tampering rejected.

### Phase 10 — Hardening & launch (M) [all]
Rate-limit audit against `10 §5`; security headers + CSP in `next.config.ts`; `noindex` on app areas; error/404/global-error pages; skeletons and empty states everywhere; keyboard/focus/contrast pass; mobile QA at 360/390/414/768/1024; nightly `verifyLedger` cron; Convex backups configured; `pnpm seed` (settings, placeholder wallets inactive, sample plans **hidden**); full Playwright happy path (sign-up → verify → KYC → admin approve → deposit → approve → invest → withdraw → complete) plus admin path.

---

## 5. Testing strategy

| Layer | Tool | Scope |
|---|---|---|
| Pure maths | Vitest | `schedule.ts`, `money.ts`, `explorers.ts` regexes, merge-field escaping |
| Convex functions | `convex-test` + Vitest (edge-runtime env) | Every 🧪 function in `04`; ledger invariant helper `expectLedgerConsistent(t, userId)` run after each money test; guard matrix; time travel via `vi.useFakeTimers()` + `t.finishAllScheduledFunctions` |
| Security | Vitest | auditLogs not exposed; sensitive fields absent from user-facing return values |
| E2E | Playwright | Happy path + admin path; Resend in test mode, OTP read from a test-only internal query guarded by `E2E=true` deployment env |
| Visual/responsive | Playwright screenshots at 360 & 1440 for 🎨 pages | Manual compare against `docs/design` |

---

## 6. Risks and open questions

1. **Convex Auth v1 longevity** — v1 is maintained today, but 2.x is the future. Keep auth code isolated in `convex/auth.ts`, `lib/auth.ts` and `(auth)` pages so a later migration is contained.
2. **otplib 13** has a new API vs. older examples — wrap it in `convex/lib/totp.ts` with tests against RFC 6238 vectors.
3. **@tanstack/react-table 9** is new — confirm API before building `DataTable`; fall back to 8.x if immature.
4. **Ledger series for charts** computed from `after` snapshots could get heavy for very active users → bounded by range; add `dailySnapshots`-style per-user rollups later if needed.
5. **Open questions for you** (sensible defaults chosen; tell me if you want otherwise):
   - Deposit review SLA text "[X] hours" on the pending screen — default "24 hours"; make it a setting?
   - Default email `EMAIL_FROM` domain — `meriverge.com` assumed.
   - Admin timezone display — Africa/Lagos per `06 §15`.
