# 04 — Business Logic

Everything that moves money or changes status lives here. Implement exactly; write a `convex-test` for each function marked 🧪.

## 1. Guards (`convex/lib/auth.ts`)

```ts
requireUser(ctx)          // signed in, email verified, not suspended*, 2FA satisfied → returns user
requireApprovedUser(ctx)  // requireUser + kycStatus === "approved"
requireAdmin(ctx)         // signed in, role === "admin", 2FA satisfied
assertNotMaintenance(ctx) // throws MAINTENANCE for user money mutations when settings.maintenanceMode
```
*`requireUser` accepts an option `{ allowSuspended: true }` for the suspended page + support.

## 2. The ledger (`convex/lib/ledger.ts`) 🧪

```ts
postLedgerEntry(ctx, {
  userId, type, description,
  dAvailable = 0, dEarnings = 0, dInvested = 0, dPendingWithdrawal = 0,
  links: { depositId?, withdrawalId?, investmentId?, payoutId?, adjustmentId?, referralRewardId? },
  createdBy?,            // admin id
  lifetime?: { deposited?, withdrawn?, earnings?, referral? }, // increments
}): Promise<{ entryId, ref, after }>
```
Rules inside:
1. Load (or create zeroed) `balances` row for user.
2. Compute new buckets. **If any bucket < 0 → throw `INSUFFICIENT_FUNDS`.** (Admin debits use the same rule: cannot push a bucket negative.)
3. All deltas must be safe integers; at least one non-zero.
4. Patch `balances` (+ lifetime counters, `updatedAt`).
5. Insert `ledgerEntries` row with `after` snapshot and a `ref`:
   - Entries linked to a deposit, withdrawal, investment or adjustment **reuse that object's ref** (`DEP-…`, `WDR-…`, `INV-…`, `ADJ-…`) so the user sees one reference per thing.
   - Otherwise a new ref by type: `earning → ERN`, `maturity_release → MAT`, `reinvest → RIN`, `referral_reward → REF`, `investment_cancel → CAN`.
6. Return the entry.

Convex mutations are transactional, so the balance patch and the entry are atomic.

### Debit order for spending
`spendFromWithdrawable(amount)` → take from `available` first, then `earnings`. Returns `{ fromAvailable, fromEarnings }`.
(Withdrawals hold from **earnings first**, then available — so earnings get paid out first. Investments spend **available first**. Store the split on the record so reversals are exact.)

## 3. Audit (`convex/lib/audit.ts`)

```ts
writeAudit(ctx, { actorId, actorRole, action, targetTable?, targetId?, subjectUserId?, reason?, before?, after?, meta? })
```
Call it in **every** admin mutation and in these user/system events: sign-up, KYC submit, 2FA enable/disable, password change, deposit submit/cancel, withdrawal request/cancel, invest, auto-reinvest toggle, payout (system), maturity (system), referral reward (system).

There is **no** query exported for `auditLogs`. Only `internal` functions may read it (for future tooling). It is viewed from the Convex dashboard.

Action names: `user.signup`, `user.suspend`, `user.unsuspend`, `user.promote_admin`, `user.reset_2fa`, `kyc.submit`, `kyc.approve`, `kyc.reject`, `wallet.create|update|delete|toggle`, `deposit.submit|cancel|approve|reject`, `withdrawal.request|cancel|complete|reject`, `plan.create|update|retire|hide|show`, `investment.create|cancel|toggle_reinvest|payout|mature|reinvest`, `balance.adjust`, `referral.reward`, `ticket.status|priority`, `settings.update`, `email.campaign.create|test|send|schedule|cancel`, `email.direct.send`.

## 4. KYC

### `kyc.generateUploadUrl` (requireUser) → upload URL.
### `kyc.submit` 🧪 (requireUser; not approved)
- Args: doc types/number, storage ids.
- Validate files: exist, `contentType` ∈ {image/jpeg, image/png, image/webp, application/pdf}, size ≤ 10 MB; ID front required; ID back required unless passport.
- Reject if user already has a `pending` submission or is `approved`.
- Insert submission `pending`; `users.kycStatus = "pending"`; notify admins (email + in-app none for admins); email user "KYC received"; audit.
### `admin.kyc.approve` 🧪 (requireAdmin)
- Submission must be `pending`. Set `approved`, reviewer, time; user `kycStatus="approved"`, `kycApprovedAt`. Email "You're verified". Notification. Audit.
### `admin.kyc.reject` 🧪
- Reason required (≥ 10 chars). Submission `rejected`; user `kycStatus="rejected"`. Email with reason. Notification. Audit.
### `admin.kyc.fileUrl` (requireAdmin) → `ctx.storage.getUrl(id)` for one of the submission's files only.

## 5. Wallets (admin)

`admin.wallets.create/update/toggleActive/delete` 🧪
- Address trimmed; basic format check per `networkKey` (regexes in `lib/explorers.ts`: btc bech32/legacy, evm `^0x[a-fA-F0-9]{40}$`, trc20 `^T[1-9A-HJ-NP-Za-km-z]{33}$`, sol base58 32–44).
- `delete` = soft delete (`deletedAt`, `isActive=false`). Blocked if the wallet has `pending` deposits (must resolve first).
- Changing an address on a wallet with pending deposits is blocked (create a new wallet instead).
- Audit with before/after.

## 6. Deposits — state machine

```
pending ──approve──▶ deposited
   │ └──reject────▶ rejected
   └──user cancel─▶ cancelled
```

### `deposits.create` 🧪 (requireApprovedUser, assertNotMaintenance)
- Args: `walletId`, `claimedCents`, `txHash`, `screenshotId?`.
- Wallet must be active and not deleted; `claimedCents ≥ wallet.minDepositCents`; ≤ 10,000,000_00 sanity cap.
- `txHash`: trimmed, 10–120 chars, `[A-Za-z0-9]` (+ `0x` prefix allowed). `txHashKey = networkKey + ":" + lower(txHash)`; **reject if any deposit already has this key** (`TX_HASH_USED`), regardless of status except `cancelled` by the same user.
- Rate limit: max 5 pending deposits per user; max 10 creates per hour.
- Insert `pending` with ref `DEP-…` and wallet snapshot. Email user "Deposit received — pending review". Email admin notify address. Notification. Audit.

### `deposits.cancel` (owner, `pending` only) → `cancelled`. Audit.

### `admin.deposits.approve` 🧪
- Args: `depositId`, `creditedCents` (> 0), `confirmed: true` (must be true), `adminNote?`.
- Must be `pending`. Patch `deposited`, `creditedCents`, reviewer.
- `postLedgerEntry({ type:"deposit", dAvailable:+credited, lifetime:{deposited:credited}, depositId, description:"Deposit · USDT (TRC20)" })`.
- **Referral check** (§10).
- Email "Deposit approved" (+credited amount, ref). Notification. Audit (`before`/`after` status, credited vs claimed).

### `admin.deposits.reject` 🧪
- Reason required. `pending → rejected`. Email with reason. Notification. Audit.

## 7. Withdrawals — state machine

```
pending ──complete(payout hash)──▶ completed
   │ └──reject(reason)──────────▶ rejected   (funds returned to available)
   └──user cancel───────────────▶ cancelled  (funds returned to available)
```

### `withdrawals.quote` (query) → `{ feeCents, netCents, minCents, withdrawableCents, requires2fa }`.

### `withdrawals.request` 🧪 (requireApprovedUser, assertNotMaintenance)
- Args: `walletId` (selects coin/network, must have `withdrawalsEnabled`), `destinationAddress`, `amountCents`, `totpCode?`.
- Validate address format for network. `amountCents ≥ minWithdrawalCents`, `amountCents > feeCents`.
- If `user.twoFactorEnabled` **or** `settings.requireTwoFactorForWithdrawals`: verify TOTP via internal action (if setting is on and user has no 2FA → `TWO_FACTOR_SETUP_REQUIRED`).
- Split: hold from earnings first, then available. `postLedgerEntry({ type:"withdrawal_hold", dEarnings:-e, dAvailable:-a, dPendingWithdrawal:+amount })`. Throws if insufficient.
- Max 3 pending withdrawals per user.
- Insert `pending` `WDR-…` with split. Emails (user + admin). Notification. Audit.

### `withdrawals.cancel` (owner, `pending`) 🧪 → `withdrawal_release`: `dPendingWithdrawal:-amount, dAvailable:+amount` → `cancelled`.

### `admin.withdrawals.complete` 🧪
- Args: `withdrawalId`, `payoutTxHash` (required), `adminNote?`. Must be `pending`.
- `postLedgerEntry({ type:"withdrawal_complete", dPendingWithdrawal:-amount, lifetime:{withdrawn:amount} })`.
- Patch `completed`. Email with hash + explorer link. Notification. Audit.

### `admin.withdrawals.reject` 🧪
- Reason required. `withdrawal_release` back to **available** (simple, documented). Patch `rejected`. Email. Notification. Audit.

## 8. Plans (admin)

- `admin.plans.create` → version 1, `familyId = crypto.randomUUID()`, `isLatest=true`.
- `admin.plans.update` → **never patch maths fields in place**. Insert a new row with `version+1`, `isLatest=true`; set previous `isLatest=false`. Cosmetic-only edits (description, popular, sortOrder) may patch the latest row in place. Audit with diff.
- `admin.plans.setStatus` (`active` | `hidden` | `retired`) on the latest version.
- Validation:
  - `rateBps` 1–100,000; `minCents ≥ 100` (=$1); `maxCents ≥ minCents`.
  - Payout interval must divide the term sensibly: `daily` any term; `weekly` needs term ≥ 1 week; `monthly` needs termUnit `months` or term ≥ 30 days; `at_maturity` always fine.
  - `ratePeriod: "term"` means the rate applies once over the whole term.
- User query `plans.listActive` → latest versions with status `active`, grouped by service, sorted.

## 9. Investments & the earnings engine

### Maths (`convex/lib/schedule.ts`) 🧪
```
termDays   = days: n | weeks: 7n | months: calendar days between startAt and addMonths(startAt, n)
endAt      = days/weeks: startAt + termDays*86400000 | months: addMonths(startAt, n) (UTC)
periods    = ratePeriod day: termDays
             week: termDays / 7
             month: termUnit=months ? termValue : termDays / 30
             term: 1
totalEarnings = floor(principalCents * rateBps * periods / 10_000)
payoutsTotal  = daily: termDays | weekly: floor(termDays/7) | monthly: termUnit=months ? termValue : floor(termDays/30) | at_maturity: 1
perPayout     = floor(totalEarnings / payoutsTotal); the LAST payout = totalEarnings - perPayout*(payoutsTotal-1)
payout times  = daily: startAt + k*1d | weekly: startAt + k*7d | monthly: addMonths(startAt, k) | at_maturity: endAt   (k = 1..payoutsTotal; final payout time = endAt)
```
Show these numbers in the invest panel (same function, exported for client use from `lib/schedule.ts`).

### `investments.create` 🧪 (requireApprovedUser, assertNotMaintenance)
- Args: `planId` (must be latest + active), `amountCents`, `autoReinvest` (false if plan disallows).
- `min ≤ amount ≤ max`; amount ≤ withdrawable.
- Spend available first, then earnings: `postLedgerEntry({ type:"investment", dAvailable:-a, dEarnings:-e, dInvested:+amount })`.
- Insert investment with terms snapshot, computed schedule, `nextPayoutAt` = first payout time. Email "Investment confirmed". Notification. Audit.

### `investments.setAutoReinvest` (owner, `active`, plan allows, `now < endAt - 24h`). Audit.

### `internal.investments.processDuePayouts` 🧪 (cron, every 15 min)
- Query `by_status_nextPayout` where `status="active"` and `nextPayoutAt ≤ now`, take 100.
- For each (each in its own scheduled mutation `payOne` to keep transactions small):
  - Compute payout index `payoutsMade+1`, amount (last one gets remainder).
  - Insert `payouts` row. `postLedgerEntry({ type:"earning", dEarnings:+amt, lifetime:{earnings:amt}, description:"Crypto Growth · payout 8 of 12" })`.
  - Patch `payoutsMade`, `paidEarningsCents`, `nextPayoutAt` = next time or `undefined` if that was the last.
  - Notification; email only if `emailPrefs.earnings` (default true).
  - Idempotency: if a `payouts` row with that `index` already exists, skip.
- If 100 were processed, `ctx.scheduler.runAfter(0, …)` again.

### `internal.investments.processMaturities` 🧪 (cron)
- `by_status_end` where `status="active"` and `endAt ≤ now` **and** `payoutsMade === payoutsTotal` (run payouts first; if not all paid, call `payOne` until done).
- If `autoReinvest` and the plan family has a latest `active` version and the principal is within its min/max:
  - In one mutation post two entries: `maturity_release` (dInvested:-p, dAvailable:+p) then `reinvest` (dAvailable:-p, dInvested:+p) linked to the **new** investment (created with the latest plan version's terms, `autoReinvest` kept on, `reinvestedFromId` set). Descriptions: "Principal released · Crypto Growth" / "Auto-reinvested · Crypto Growth".
  - Old investment → `reinvested`, `reinvestedIntoId` set. Email "Plan matured — auto-reinvested".
- Else: `maturity_release` (dInvested:-p, dAvailable:+p) → `matured`. Email "Plan matured — principal released". If auto-reinvest was on but impossible, say why.
- Audit (system).

### `admin.investments.cancel` 🧪
- Reason required. Active only. Release principal: `investment_cancel` (dInvested:-p, dAvailable:+p). Earnings already paid stay. `cancelled`. Email. Audit.

## 10. Referrals 🧪

On `admin.deposits.approve`, after crediting:
```
if user.referredBy
 and no referralRewards row exists with referredUserId = user
 and this is the user's first deposit with status "deposited":
   referrer = get(user.referredBy); must be active (not suspended)
   amount = floor(creditedCents * settings.referralBps / 10_000)
   if amount > 0:
     insert referralRewards
     postLedgerEntry(referrer, { type:"referral_reward", dAvailable:+amount, lifetime:{referral:amount}, description:"Referral reward · <name> first deposit" })
     email + notification to referrer; audit (system)
```
Sign-up: resolve referral code from form field or `mv_ref` cookie (set by `/r/[code]`), case-insensitive; ignore if invalid or self.

## 11. Admin balance adjustments 🧪

`admin.users.adjustBalance({ userId, bucket: "available"|"earnings", direction: "credit"|"debit", amountCents, reason, notifyUser, userFacingNote? })`
- `reason` required, ≥ 10 chars (internal; goes to `adjustments` + audit, never shown to user).
- Insert `adjustments` (ref `ADJ-…`), then `postLedgerEntry({ type: admin_credit|admin_debit, dAvailable or dEarnings ±amount, adjustmentId, createdBy: admin, description: userFacingNote || "Balance adjustment" })`. Debit cannot push bucket below 0.
- Audit: `balance.adjust` with before/after balances and reason.
- If `notifyUser`: notification + email "Your balance was updated" (shows amount, direction and `userFacingNote`; never the internal reason).

Also: `admin.users.suspend({ reason })`, `unsuspend`, `resetTwoFactor`, `promoteToAdmin` (confirm dialog), `updateProfile` (name/phone/country). All audited.

## 12. Support

- `support.createTicket({ subject, category, body, attachmentIds })` (requireUser allowSuspended) → ticket `open`, first message, `unreadForAdmin=true`. Admin email.
- `support.reply({ ticketId, body, attachmentIds })` owner → status `open`, unreadForAdmin. Admin reply → `answered`, unreadForUser, email to user.
- `support.close` (owner or admin). `admin.support.setPriority`.
- Attachments: images/PDF ≤ 10 MB, max 3 per message; URLs served only to the ticket owner and admins.

## 13. Notifications (`convex/lib/notify.ts`)

`notify(ctx, userId, { kind, title, body, href, email?: { template, props, category } })`
- Inserts `notifications` row.
- If `email`: checks category (`critical` always; `earnings`/`announcements` respect `emailPrefs`) and schedules `internal.emails.send.sendTemplate` via `ctx.scheduler.runAfter(0, …)` (actions can't run inside mutations).
- `notifications.list` (paginated), `notifications.unreadCount`, `markRead(id)`, `markAllRead()`.

## 14. Admin email messaging 🧪

Functions in `convex/admin/emails.ts`:

| Function | Notes |
|---|---|
| `createDraft({ subject, preheader?, bodyJson, ctaLabel?, ctaUrl?, audience })` | status `draft`. `ctaUrl` must be https. Audit. |
| `updateDraft(id, …)` | draft/scheduled only |
| `previewRecipients(audience)` (query) | returns count + first 5 names; for `user` returns that user |
| `sendTest(id)` (action) | renders and sends to the acting admin's email only. Audit. |
| `sendNow(id)` | status → `sending`; schedules `internal.admin.emails.dispatch(id, cursor=null)`. Audit. |
| `schedule(id, scheduledFor)` | must be ≥ now + 5 min. status `scheduled`. Audit. |
| `cancel(id)` | scheduled/draft → `cancelled`. Audit. |
| `internal.dispatchScheduled` (cron 5 min) | picks `scheduled` with `scheduledFor ≤ now` → `sendNow` path |
| `internal.dispatch(id, cursor)` (action) | paginate recipients by audience (100 per page). For each: skip suspended users (except `user` audience); for broadcasts skip if `emailPrefs.announcements === false` (insert delivery `skipped`). Render HTML once per batch with per-recipient merge fields (`{{firstName}}`), send via `resend.batch.send` (≤ 100). Insert `emailDeliveries` with resend ids / errors; update campaign counters. If more pages → `scheduler.runAfter(1000, dispatch, nextCursor)`. Finish → `sent` (or `failed` if every send failed). |

- **Direct email to a single user** also inserts an in-app notification (title = subject, body = first 140 chars of text, href none) and is always delivered (account communication).
- Broadcast emails include a footer "You're receiving this because you have a Meriverge account. [Unsubscribe from announcements]" — link to a signed URL `GET /unsubscribe?u=<userId>&t=<hmac>` (HTTP action) that flips `emailPrefs.announcements=false`.
- Merge fields supported in subject and body: `{{firstName}}`, `{{lastName}}`, `{{email}}`.
- Rate: max 1 broadcast in `sending` at a time.

## 15. Settings

`settings.public` (query, unauthenticated) → contact + company details + `showActivityFeed` for the marketing site.
`admin.settings.update` → validates, patches, audits with diff.

## 16. Admin dashboard queries

`admin.dashboard.overview` → queue counts (pending KYC, deposits, withdrawals, open tickets), totals (users, deposited, withdrawn, earnings credited, AUM = Σ investedCents), last-14-days series from `dailySnapshots` (+ today live), invested-by-service breakdown (Σ active principal by `terms.service`), "waiting for action" list (oldest 10 across queues).

`internal.admin.dashboard.snapshotDay` (cron) writes yesterday's `dailySnapshots`.

## 17. Error codes

`UNAUTHENTICATED, FORBIDDEN, EMAIL_NOT_VERIFIED, TWO_FACTOR_REQUIRED, TWO_FACTOR_INVALID, TWO_FACTOR_SETUP_REQUIRED, KYC_REQUIRED, SUSPENDED, MAINTENANCE, INVALID_STATE, INSUFFICIENT_FUNDS, BELOW_MINIMUM, ABOVE_MAXIMUM, TX_HASH_USED, INVALID_ADDRESS, INVALID_FILE, RATE_LIMITED, NOT_FOUND, VALIDATION`.
Each maps to a friendly message in `lib/errors.ts` for toasts.
