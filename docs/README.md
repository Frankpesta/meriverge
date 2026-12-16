# Meriverge — Build Docs

These documents are the complete specification for building **Meriverge**: a fixed-rate crypto investment platform with an animated marketing site, a KYC-gated user dashboard, and a full `/admin` back office — all in one Next.js app.

They are written for **Claude Code**. Put this folder in the repo at `/docs`, copy `CLAUDE.md` to the repo root, and work through `11-build-plan.md` phase by phase.

## Reading order

| # | File | What it covers |
|---|------|----------------|
| — | `CLAUDE.md` | Rules Claude Code follows on every task (copy to repo root) |
| 01 | `01-product-spec.md` | What we're building, roles, every business rule and decision |
| 02 | `02-architecture.md` | Stack, folder structure, routing, gating, env vars |
| 03 | `03-data-model.md` | Full Convex schema, indexes, enums, money rules |
| 04 | `04-business-logic.md` | Ledger, deposits, withdrawals, investments, earnings engine, referrals, admin adjustments, audit trail, crons — with state machines |
| 05 | `05-user-dashboard.md` | Every user route, designed and undesigned, with contents and states |
| 06 | `06-admin.md` | Every `/admin` route, designed and undesigned |
| 07 | `07-marketing-site.md` | Public pages, sections and scroll animations |
| 08 | `08-design-system.md` | Tokens, typography, components, charts (Recharts), motion, mobile-first rules |
| 09 | `09-emails.md` | Resend + React Email: layout and every transactional template |
| 10 | `10-security.md` | Authorization, validation, file handling, rate limits, audit |
| 11 | `11-build-plan.md` | Phased tasks with acceptance criteria |

## Design source

The visual source of truth is the **`design/` folder** in these docs: the exact source file of every screen on the Meriverge Design canvas (Website, User dashboard and Admin). Read `design/README.md` first — it explains the file format and maps every file to its route. Where a page exists there, match it. Where it doesn't, build it from `08-design-system.md` using the same components so it looks like it was designed with the rest.

Live canvas (viewable only by the project owner in Claude — Claude Code can't open it): https://claude.ai/artifact/Nn1LoVj1EsdNbENypYnevf

## Locked decisions (summary)

- **One Next.js app.** Marketing site, `/dashboard/*` for users, `/admin/*` for admins (route group in the same app).
- **Stack:** Next.js (App Router) + TypeScript + Tailwind + shadcn/ui + Framer Motion + **Convex** (DB, functions, file storage, crons) + **Convex Auth** + **Resend** + **React Email** + **Recharts**. Deploy on Vercel.
- **Fixed-rate plans**, created by the admin, grouped by service. Earnings schedule set per plan. Principal locked until maturity; user picks auto-reinvest per investment.
- **Crypto-only deposits** into **company-managed wallets** (admin creates, edits, deletes). User submits a **transaction hash** (optional screenshot). Deposit stays **Pending** until an admin confirms receipt and enters the USD amount, then **Deposited**.
- **USD balances.**
- **Withdrawals:** user requests → **Pending** → admin sends crypto and records payout hash → **Completed** (or **Rejected** with reason, funds returned). Admin-set fee and minimum per coin.
- **KYC:** no tiers. After sign-up + email verification the user lands on the KYC page: ID front, ID back, proof of address. Manual admin approval. **Nothing else in the dashboard is accessible until approved.**
- **Single admin role** with full control. Every balance change requires a reason and writes to a **backend-only audit log** (not shown in any UI).
- **Referral:** one level, admin-set % of the referred user's **first approved deposit**.
- **Admin email messaging:** admins send branded emails to a single user, all users, or a segment — compose, preview, test, send now or schedule; broadcasts respect an announcements opt-out.
- **v1 includes:** EV charging spot plans, support tickets, live chat widget (Tawk.to). **Not in v1:** community fund, CSV exports, landing-page live activity feed.
- **Mobile-first, fully responsive.**
