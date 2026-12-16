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
