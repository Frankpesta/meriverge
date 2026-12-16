# 02 — Architecture

## 1. Stack

| Concern | Choice |
|---|---|
| Framework | Next.js (App Router, React Server Components), TypeScript strict |
| Styling | Tailwind CSS (tokens in `08-design-system.md`), shadcn/ui primitives, `tailwind-merge`, `clsx` |
| Motion | Framer Motion (+ CSS scroll-driven animations on marketing pages with a Framer fallback) |
| Backend | Convex (DB, queries, mutations, actions, HTTP actions, file storage, scheduler, crons) |
| Auth | Convex Auth — `Password` provider with `ResendOTP` for email verification and `ResendOTPPasswordReset` for reset |
| 2FA | TOTP via `otplib` in a `"use node"` Convex action; secrets encrypted with `TOTP_ENCRYPTION_KEY` (AES-GCM) |
| Email | Resend + React Email |
| Charts | Recharts |
| Forms | react-hook-form + zod |
| Toasts | sonner |
| Live chat | Tawk.to embed (client component, env-driven) |
| Market data (marketing + ticker) | TradingView widgets (embed) + CoinGecko public API via a cached Next route handler |
| Hosting | Vercel (app) + Convex Cloud |

## 2. Folder structure

```
/app
  /(marketing)
    layout.tsx              # Nav + Footer + Tawk
    page.tsx                # Home
    about/page.tsx
    services/page.tsx
    markets/page.tsx
    help/page.tsx
    legal/page.tsx
    legal/[doc]/page.tsx    # terms | privacy | risk | aml-kyc | cookies | complaints
    r/[code]/route.ts       # referral cookie → redirect /sign-up
  /(auth)
    layout.tsx              # split-screen auth layout
    sign-up/page.tsx
    sign-in/page.tsx
    verify-email/page.tsx
    forgot-password/page.tsx
    reset-password/page.tsx
    two-factor/page.tsx     # TOTP challenge after password sign-in
  /(dashboard)
    dashboard/
      layout.tsx            # sidebar + topbar + mobile tab bar; gate logic
      page.tsx              # Home
      verification/page.tsx # KYC
      suspended/page.tsx
      plans/page.tsx
      plans/[planId]/page.tsx
      investments/page.tsx
      investments/[investmentId]/page.tsx
      deposit/page.tsx
      deposits/[depositId]/page.tsx
      withdraw/page.tsx
      withdrawals/[withdrawalId]/page.tsx
      transactions/page.tsx
      transactions/[entryId]/page.tsx
      referrals/page.tsx
      support/page.tsx
      support/new/page.tsx
      support/[ticketId]/page.tsx
      notifications/page.tsx
      settings/page.tsx            # redirects to /settings/profile
      settings/profile/page.tsx
      settings/security/page.tsx
      settings/notifications/page.tsx
  /(admin)
    admin/
      layout.tsx            # admin sidebar + topbar; requireAdmin
      page.tsx              # Overview
      users/page.tsx
      users/[userId]/page.tsx
      kyc/page.tsx
      kyc/[submissionId]/page.tsx
      payments/page.tsx     # tabs: deposits | withdrawals (queue view from design)
      deposits/[depositId]/page.tsx
      withdrawals/[withdrawalId]/page.tsx
      investments/page.tsx
      investments/[investmentId]/page.tsx
      transactions/page.tsx           # full ledger
      transactions/[entryId]/page.tsx
      plans/page.tsx
      plans/new/page.tsx
      plans/[planId]/page.tsx
      wallets/page.tsx                # wallets & fees (design)
      wallets/new/page.tsx
      wallets/[walletId]/page.tsx
      support/page.tsx
      support/[ticketId]/page.tsx
      emails/page.tsx                 # campaigns list
      emails/new/page.tsx             # composer
      emails/[campaignId]/page.tsx    # campaign detail + recipients
      settings/page.tsx               # platform settings
      account/page.tsx                # admin's own profile + 2FA
  api/market/route.ts       # cached CoinGecko prices for ticker
  not-found.tsx, error.tsx, global-error.tsx
/components
  /ui /brand /marketing /dashboard /admin /charts /motion /forms
/convex
  schema.ts auth.ts auth.config.ts http.ts crons.ts
  users.ts kyc.ts wallets.ts deposits.ts withdrawals.ts plans.ts investments.ts
  ledger.ts referrals.ts support.ts notifications.ts settings.ts twoFactor.ts
  admin/ (dashboard.ts users.ts kyc.ts payments.ts investments.ts plans.ts wallets.ts support.ts emails.ts settings.ts)
  emails/ (send.ts, templates registry)
  lib/ (auth.ts ledger.ts audit.ts money.ts refs.ts errors.ts notify.ts schedule.ts crypto.ts)
/emails                      # React Email templates (shared by Convex actions)
/lib                         # client utils: format.ts, explorers.ts, validators.ts
/docs                        # these files
```

## 3. Routing, middleware & gating

**Next middleware** (`middleware.ts`, Convex Auth's `convexAuthNextjsMiddleware`):
- Unauthenticated → `/dashboard/*` or `/admin/*` redirects to `/sign-in?next=…`.
- Authenticated → `/sign-in`, `/sign-up` redirect to `/dashboard`.

**Dashboard layout** (server component) preloads `users.me` and enforces:
1. Email not verified → `/verify-email`.
2. 2FA enabled and session not 2FA-verified → `/two-factor`.
3. `status === "suspended"` → `/dashboard/suspended`.
4. `kycStatus !== "approved"` and path not in the allow-list (`verification`, `settings/*`, `notifications`, `support/*`) → `/dashboard/verification`.
5. `role === "admin"` visiting `/dashboard` → `/admin`.

**Admin layout**: `role !== "admin"` → `notFound()` (don't reveal the area exists).

Server functions enforce the same rules independently (see `10-security.md`).

### Session 2FA flag
Convex Auth session + a `sessionFlags` row `{ sessionId, twoFactorVerifiedAt }`. `requireUser` checks: if `user.twoFactorEnabled` and the current session has no `twoFactorVerifiedAt`, throw `TWO_FACTOR_REQUIRED`.

## 4. Data fetching patterns

- Server components: `preloadQuery` + client `usePreloadedQuery` for live data.
- Lists: Convex `paginate()` with `usePaginatedQuery` (25 per page), cursor-based "Load more" on mobile, numbered pages on desktop for admin tables (store page cursors).
- Mutations via `useMutation`; show `sonner` toasts; optimistic updates only for non-money UI (notification read, toggles).
- File uploads: `generateUploadUrl` mutation → POST file → pass `storageId` to the domain mutation, which validates type/size via `ctx.storage.getMetadata`.

## 5. Scheduled work

`convex/crons.ts`:
| Job | Schedule | Function |
|---|---|---|
| Process due payouts | every 15 min | `internal.investments.processDuePayouts` (batches of 100, reschedules itself if more) |
| Process maturities | every 15 min | `internal.investments.processMaturities` |
| Send scheduled email campaigns | every 5 min | `internal.admin.emails.dispatchScheduled` |
| Clean expired upload drafts | daily 03:00 UTC | `internal.files.cleanupOrphans` |
| Daily platform snapshot (for admin charts) | daily 00:05 UTC | `internal.admin.dashboard.snapshotDay` |

## 6. Environment variables

```
# Next
NEXT_PUBLIC_CONVEX_URL=
NEXT_PUBLIC_SITE_URL=https://meriverge.com
NEXT_PUBLIC_TAWK_PROPERTY_ID=
NEXT_PUBLIC_TAWK_WIDGET_ID=

# Convex (set with `npx convex env set`)
SITE_URL=https://meriverge.com
AUTH_RESEND_KEY=            # Resend API key used by Convex Auth OTP
RESEND_API_KEY=
EMAIL_FROM="Meriverge <no-reply@meriverge.com>"
EMAIL_REPLY_TO=support@meriverge.com
ADMIN_EMAILS=admin@meriverge.com,ops@meriverge.com   # promoted to admin on first sign-in
TOTP_ENCRYPTION_KEY=        # 32-byte base64
EMAIL_UNSUB_SECRET=         # HMAC secret for one-click unsubscribe links
JWT_PRIVATE_KEY= / JWKS=    # Convex Auth keys
COINGECKO_API_KEY=          # optional
```

## 7. Third-party embeds

- **Tawk.to**: `components/TawkChat.tsx`, loaded with `next/script` `strategy="lazyOnload"` in marketing and dashboard layouts only. When logged in, call `Tawk_API.setAttributes({ name, email, ref })`. Hide on screens `< 640px` while a bottom sheet is open.
- **TradingView**: widget embeds on `/markets` and the marketing ticker, dark theme, lazy-loaded when in viewport.
