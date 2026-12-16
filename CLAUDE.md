# CLAUDE.md — Meriverge

You are building Meriverge. The full spec lives in `/docs`. Read the relevant doc before starting any task; when docs and your assumptions disagree, the docs win. If a doc is ambiguous, pick the most conservative reading (safer for user funds), note it in `docs/DECISIONS.md`, and continue.

## Stack (do not substitute)

- Next.js App Router, TypeScript (strict), Tailwind CSS, shadcn/ui, Framer Motion, lucide-react icons
- Convex (database, queries/mutations/actions, file storage, scheduled functions, crons)
- Convex Auth (`@convex-dev/auth`) with Password provider + Resend OTP email verification and password reset
- Resend + React Email (`@react-email/components`) for every email
- Recharts for every chart
- `otplib` (in a Convex `"use node"` action) for TOTP 2FA, `qrcode` for QR images
- `zod` for form validation (client) — Convex `v` validators on the server
- `react-hook-form` for forms, `sonner` for toasts, `date-fns` for dates
- Package manager: pnpm

## Non-negotiable rules

1. **Money is integer cents.** Every amount is stored and computed as an integer number of US cents (`amountCents`). Never use floats for money. Format only at the edge with `formatUsd(cents)`.
2. **Balances change only through the ledger.** Any change to a user's balance must go through `convex/lib/ledger.ts → postLedgerEntry()` inside a mutation. Never patch `balances` directly anywhere else.
3. **Every admin write is audited.** Every admin mutation calls `writeAudit()` (see `04-business-logic.md`). The `auditLogs` table has **no public query** — it is readable only from the Convex dashboard or internal functions.
4. **Authorization on the server, always.** Every public query/mutation starts with one of: `requireUser`, `requireApprovedUser`, `requireAdmin`. UI gating is convenience only.
5. **KYC gate.** All user-facing dashboard functions except auth, KYC, settings/profile, notifications and support use `requireApprovedUser`.
6. **Idempotency & state machines.** Status transitions are validated against the allowed transitions in `04-business-logic.md`. A mutation that receives an item in the wrong state throws a `ConvexError` with a clear code.
7. **Mobile-first.** Write base styles for ~360px, then `sm:`, `md:`, `lg:`, `xl:` up. Every page must work at 360px with no horizontal page scroll (wide tables scroll inside their own container).
8. **Match the design.** Before building any 🎨 page, open its source in `docs/design/` (see `docs/design/README.md` for the file → route map and how to read the format) and match its layout, spacing, copy and motion. Use tokens and components from `08-design-system.md`. No new colours, fonts or radii without adding them to the tokens first.
9. **Accessibility.** Real `<button>`/`<a>`/`<label>`; icon-only buttons get `aria-label`; focus rings visible; colour contrast ≥ 4.5:1; respect `prefers-reduced-motion`.
10. **No fake data in production paths.** Seed scripts may create demo data behind `SEED_DEMO=true`; components never hardcode numbers.

## Conventions

- Convex files by domain: `convex/users.ts`, `convex/kyc.ts`, `convex/deposits.ts`, `convex/withdrawals.ts`, `convex/investments.ts`, `convex/plans.ts`, `convex/wallets.ts`, `convex/ledger.ts`, `convex/referrals.ts`, `convex/support.ts`, `convex/notifications.ts`, `convex/settings.ts`, `convex/admin/*.ts`, `convex/emails/*.ts`, `convex/crons.ts`.
- Shared helpers in `convex/lib/` (`auth.ts`, `ledger.ts`, `audit.ts`, `money.ts`, `refs.ts`, `errors.ts`, `notify.ts`).
- Human-readable references: `DEP-000123`, `WDR-000045`, `INV-000310`, `ERN-…`, `REF-…`, `ADJ-…`, `MAT-…`, `T-1042` via `convex/lib/refs.ts` counters.
- Components: `components/ui` (shadcn), `components/brand`, `components/marketing`, `components/dashboard`, `components/admin`, `components/charts`, `components/motion`.
- Server components by default; `"use client"` only where needed (forms, charts, motion, Convex hooks).
- Errors: throw `new ConvexError({ code, message })`; show `message` in a toast.
- After each phase: `pnpm lint`, `pnpm typecheck`, `pnpm test` must pass.

## Testing

- `convex-test` + Vitest for every mutation that touches money or status (deposit approve/reject, withdrawal request/complete/reject, invest, payout, maturity, reinvest, referral reward, admin adjustment).
- Playwright smoke tests for: sign-up → verify → KYC submit → admin approve → deposit → admin approve → invest → withdraw request → admin complete.

<!-- BEGIN:convex-agent-rules -->

## This is NOT the Convex you know

<!-- prettier-ignore -->
This version of Convex may differ from your training data: APIs, conventions and
recommended components may all have changed. Before writing any Convex code,
read `node_modules/convex/docs/what-to-use-when.md` first, then the relevant
guide in `node_modules/convex/docs/`. They match the installed version.

`node_modules/convex/docs/index.md` lists every page.

`npx convex dev` adds this block back if it's removed, so commit it with your
work.

<!-- To turn this off, run npx convex ai-files disable. -->
<!-- END:convex-agent-rules -->
