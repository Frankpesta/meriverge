# 10 — Security

## 1. Authentication
- Convex Auth Password provider; passwords ≥ 12 chars, 3 of 4 character classes, checked against a small common-password list.
- Email verification required before any dashboard access (OTP, 15-min expiry, 5 attempts then resend).
- Password reset via OTP; on success, sign out all other sessions and send `security.password_changed`.
- **2FA (TOTP)**: secret generated in a `"use node"` action, stored AES-GCM encrypted (`TOTP_ENCRYPTION_KEY`); verification allows ±1 step; 5 failed attempts per 15 min → `RATE_LIMITED`. 8 recovery codes, SHA-256 hashed, single-use. Admins **must** use 2FA.
- Sessions: 30-day "keep me signed in", otherwise 24 h; list and revoke in settings.

## 2. Authorization
- Every public Convex function begins with a guard (`requireUser` / `requireApprovedUser` / `requireAdmin`).
- Ownership checks on every by-id read: user functions verify `doc.userId === user._id`, else `NOT_FOUND` (never `FORBIDDEN`, to avoid leaking existence).
- Admin functions live under `convex/admin/*` and all use `requireAdmin`.
- `auditLogs`: **no exported query or mutation**; only `internal` writes. Add an ESLint rule / test that fails if any non-internal export in `convex/` references `"auditLogs"` in a `query`.
- Fields never returned to clients: `twoFactorSecretEnc`, `twoFactorPendingSecretEnc`, `twoFactorRecoveryHashes`, KYC storage ids (users get booleans like `hasIdBack`), `adminNote`, adjustment `reason` (user side), `ipHash`. Use explicit return validators / mappers per query.

## 3. Files
- Uploads only through `generateUploadUrl` (auth required). Domain mutations verify `ctx.storage.getMetadata(id)`: content type allow-list (jpeg, png, webp, pdf), size ≤ 10 MB, and that the file isn't already attached elsewhere.
- KYC files and ticket attachments are served only via authorised queries returning short-lived `ctx.storage.getUrl` — admin or owner only. Never put KYC files in `public/`.
- Orphaned uploads (not attached within 24 h) deleted by the cleanup cron.

## 4. Money integrity
- Balance changes only via `postLedgerEntry` (single code path, non-negative buckets enforced).
- Status transitions validated (`INVALID_STATE`); approvals are idempotent by state check.
- Tx hash uniqueness via `txHashKey` index check inside the create mutation (Convex serializable transactions make the check-then-insert safe).
- Unit tests assert ledger invariants after every money mutation: `available, earnings, invested, pendingWithdrawal ≥ 0` and `Σ ledger deltas == balances` per user (write an internal `verifyLedger(userId)` used by tests and a nightly admin-only check that emails the admin if any user drifts).

## 5. Rate limits (`@convex-dev/rate-limiter`)
| Action | Limit |
|---|---|
| sign-in attempts per email | 10 / 15 min |
| OTP send | 5 / hour |
| 2FA verify | 5 / 15 min |
| deposit create | 10 / hour, max 5 pending |
| withdrawal request | 5 / hour, max 3 pending |
| ticket create | 10 / day |
| contact form (per IP hash) | 5 / hour |
| admin email send-now | 1 broadcast sending at a time |

## 6. Web security
- Security headers in `next.config.ts`: CSP (self, Convex, Resend images, TradingView, Tawk, CoinGecko via server only), `X-Frame-Options: DENY` (except none needed), `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy` (camera only on `/dashboard/verification`).
- All admin-rendered rich text (email preview) in a sandboxed iframe; user-generated text rendered as text (no `dangerouslySetInnerHTML`).
- Explorer links built from a fixed map in `lib/explorers.ts` (never from user input).
- Validate wallet addresses and tx hashes with strict regexes per network.
- `noindex` on `/dashboard` and `/admin`.

## 7. Operational
- Admin accounts created only via `ADMIN_EMAILS` or by an existing admin (promotion audited).
- Maintenance mode blocks user money mutations server-side.
- Backups: enable Convex scheduled exports (daily) to an S3-compatible bucket.
- Logging: Convex logs for errors; never log secrets, full KYC data or full addresses in plain logs (mask middle).
