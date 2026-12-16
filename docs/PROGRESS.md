# Progress

## 2026-12-16 — Phase 0 (part 1): installation
- Docs moved to `/docs`; `docs/PLAN.md` (end-to-end plan) and `docs/DECISIONS.md` written.
- Next.js 16.5 (App Router, TS strict, Tailwind 4, ESLint) scaffolded; `cacheComponents` off (D4).
- Dependencies installed: Convex, Convex Auth 0.0.100 + @auth/core (D2), rate-limiter, Resend, React Email, motion, lucide, Recharts, otplib, qrcode, zod, react-hook-form, sonner, date-fns, TanStack Table, TipTap, MDX; dev: Vitest, convex-test, Playwright, react-email, Prettier.
- shadcn/ui initialised (Radix, lucide) with 29 primitives.
- Configs: `vitest.config.ts`, `playwright.config.ts`, `.env.example`, scripts (`typecheck`, `test`, `test:e2e`, `email`).
- **Next:** user runs `npx convex dev`; then Phase 0 code (schema, auth, lib/, tokens, brand).
