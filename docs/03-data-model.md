# 03 — Data Model (Convex)

All money fields are **integer cents** (`v.int64()` is not required; use `v.number()` and assert `Number.isSafeInteger`). All timestamps are ms since epoch (`v.number()`).

## 1. `convex/schema.ts`

```ts
import { defineSchema, defineTable } from "convex/server";
import { authTables } from "@convex-dev/auth/server";
import { v } from "convex/values";

const kycStatus = v.union(v.literal("not_submitted"), v.literal("pending"), v.literal("approved"), v.literal("rejected"));
const service = v.union(
  v.literal("crypto"), v.literal("forex"), v.literal("metals"), v.literal("energy"),
  v.literal("real_estate"), v.literal("ev_charging"), v.literal("retirement"),
);
const ratePeriod = v.union(v.literal("day"), v.literal("week"), v.literal("month"), v.literal("term"));
const termUnit = v.union(v.literal("days"), v.literal("weeks"), v.literal("months"));
const payoutFrequency = v.union(v.literal("daily"), v.literal("weekly"), v.literal("monthly"), v.literal("at_maturity"));

export default defineSchema({
  ...authTables, // users, authAccounts, authSessions, ... (users table is extended below)

  users: defineTable({
    // Convex Auth fields
    email: v.optional(v.string()),
    emailVerificationTime: v.optional(v.number()),
    name: v.optional(v.string()),
    image: v.optional(v.string()),
    // Meriverge fields
    firstName: v.optional(v.string()),
    lastName: v.optional(v.string()),
    phone: v.optional(v.string()),
    country: v.optional(v.string()),           // ISO-3166 alpha-2
    role: v.optional(v.union(v.literal("user"), v.literal("admin"))), // default "user"
    status: v.optional(v.union(v.literal("active"), v.literal("suspended"))), // default "active"
    suspendedReason: v.optional(v.string()),
    kycStatus: v.optional(kycStatus),           // default "not_submitted"
    kycApprovedAt: v.optional(v.number()),
    referralCode: v.optional(v.string()),
    referredBy: v.optional(v.id("users")),
    twoFactorEnabled: v.optional(v.boolean()),
    twoFactorSecretEnc: v.optional(v.string()), // AES-GCM encrypted, never returned to client
    twoFactorPendingSecretEnc: v.optional(v.string()),
    twoFactorRecoveryHashes: v.optional(v.array(v.string())), // SHA-256 of 8 one-time codes; remove on use
    suspendedReasonVisible: v.optional(v.boolean()),           // show suspendedReason on /dashboard/suspended
    emailPrefs: v.optional(v.object({ earnings: v.boolean(), announcements: v.boolean() })),
    lastSeenAt: v.optional(v.number()),
    publicRef: v.optional(v.string()),          // "MV-104233" shown in admin/support
  })
    .index("email", ["email"])
    .index("by_referralCode", ["referralCode"])
    .index("by_role", ["role"])
    .index("by_kycStatus", ["kycStatus"])
    .index("by_status", ["status"])
    .index("by_referredBy", ["referredBy"])
    .searchIndex("search_users", { searchField: "name", filterFields: ["kycStatus", "status", "role"] }),

  sessionFlags: defineTable({
    sessionId: v.id("authSessions"),
    twoFactorVerifiedAt: v.optional(v.number()),
    userAgent: v.optional(v.string()),
    ipCountry: v.optional(v.string()),
  }).index("by_session", ["sessionId"]),

  balances: defineTable({
    userId: v.id("users"),
    availableCents: v.number(),
    earningsCents: v.number(),
    investedCents: v.number(),
    pendingWithdrawalCents: v.number(),
    lifetimeDepositedCents: v.number(),
    lifetimeWithdrawnCents: v.number(),
    lifetimeEarningsCents: v.number(),
    lifetimeReferralCents: v.number(),
    updatedAt: v.number(),
  }).index("by_user", ["userId"]),

  ledgerEntries: defineTable({
    userId: v.id("users"),
    ref: v.string(),                     // ERN-000123 etc
    type: v.union(
      v.literal("deposit"), v.literal("withdrawal_hold"), v.literal("withdrawal_release"),
      v.literal("withdrawal_complete"), v.literal("investment"), v.literal("earning"),
      v.literal("maturity_release"), v.literal("reinvest"), v.literal("referral_reward"),
      v.literal("admin_credit"), v.literal("admin_debit"), v.literal("investment_cancel"),
    ),
    // signed deltas per bucket (cents); at least one non-zero
    dAvailable: v.number(),
    dEarnings: v.number(),
    dInvested: v.number(),
    dPendingWithdrawal: v.number(),
    // resulting balances snapshot (for statements & audit)
    after: v.object({ available: v.number(), earnings: v.number(), invested: v.number(), pendingWithdrawal: v.number() }),
    // what caused it
    depositId: v.optional(v.id("deposits")),
    withdrawalId: v.optional(v.id("withdrawals")),
    investmentId: v.optional(v.id("investments")),
    payoutId: v.optional(v.id("payouts")),
    adjustmentId: v.optional(v.id("adjustments")),
    referralRewardId: v.optional(v.id("referralRewards")),
    description: v.string(),             // user-facing: "Crypto Growth · payout 8 of 12"
    createdBy: v.optional(v.id("users")),// admin for admin-originated entries
    createdAt: v.number(),
  })
    .index("by_user_time", ["userId", "createdAt"])
    .index("by_user_type_time", ["userId", "type", "createdAt"])
    .index("by_ref", ["ref"])
    .index("by_type_time", ["type", "createdAt"]),

  kycSubmissions: defineTable({
    userId: v.id("users"),
    idDocType: v.union(v.literal("passport"), v.literal("national_id"), v.literal("drivers_licence"), v.literal("residence_permit")), // D62
    idDocNumber: v.string(),
    idFrontId: v.id("_storage"),
    idBackId: v.optional(v.id("_storage")),
    addressDocType: v.union(v.literal("utility_bill"), v.literal("bank_statement"), v.literal("tenancy_agreement"), v.literal("government_letter")),
    addressDocId: v.id("_storage"),
    status: v.union(v.literal("pending"), v.literal("approved"), v.literal("rejected")),
    rejectionReason: v.optional(v.string()),
    reviewedBy: v.optional(v.id("users")),
    reviewedAt: v.optional(v.number()),
    submittedAt: v.number(),
  })
    .index("by_user", ["userId", "submittedAt"])
    .index("by_status_time", ["status", "submittedAt"]),

  wallets: defineTable({
    coin: v.string(),          // "USDT"
    network: v.string(),       // "Tron (TRC20)"
    networkKey: v.string(),    // "trc20" — used for explorer links & hash uniqueness
    address: v.string(),
    label: v.optional(v.string()), // internal
    isActive: v.boolean(),
    minDepositCents: v.number(),
    minWithdrawalCents: v.number(),
    withdrawalFeeCents: v.number(),
    withdrawalsEnabled: v.boolean(),
    sortOrder: v.number(),
    deletedAt: v.optional(v.number()), // soft delete; deposits keep referencing it
    createdAt: v.number(),
    updatedAt: v.number(),
  }).index("by_active", ["isActive", "sortOrder"]),

  deposits: defineTable({
    userId: v.id("users"),
    ref: v.string(),                 // DEP-000123
    walletId: v.id("wallets"),
    coin: v.string(), network: v.string(), networkKey: v.string(), walletAddress: v.string(), // snapshot
    claimedCents: v.number(),
    creditedCents: v.optional(v.number()),
    txHash: v.string(),
    txHashKey: v.string(),           // `${networkKey}:${txHash.toLowerCase().trim()}` — unique
    screenshotId: v.optional(v.id("_storage")),
    status: v.union(v.literal("pending"), v.literal("deposited"), v.literal("rejected"), v.literal("cancelled")),
    rejectionReason: v.optional(v.string()),
    reviewedBy: v.optional(v.id("users")),
    reviewedAt: v.optional(v.number()),
    adminNote: v.optional(v.string()),   // internal
    createdAt: v.number(),
  })
    .index("by_user_time", ["userId", "createdAt"])
    .index("by_status_time", ["status", "createdAt"])
    .index("by_txHashKey", ["txHashKey"])
    .index("by_ref", ["ref"]),

  withdrawals: defineTable({
    userId: v.id("users"),
    ref: v.string(),                 // WDR-000045
    coin: v.string(), network: v.string(), networkKey: v.string(),
    destinationAddress: v.string(),
    amountCents: v.number(),         // debited from user
    feeCents: v.number(),
    netCents: v.number(),            // amount - fee (value to send)
    fromEarningsCents: v.number(),   // how the hold was split (to refund correctly)
    fromAvailableCents: v.number(),
    status: v.union(v.literal("pending"), v.literal("completed"), v.literal("rejected"), v.literal("cancelled")),
    payoutTxHash: v.optional(v.string()),
    rejectionReason: v.optional(v.string()),
    processedBy: v.optional(v.id("users")),
    processedAt: v.optional(v.number()),
    adminNote: v.optional(v.string()),
    createdAt: v.number(),
  })
    .index("by_user_time", ["userId", "createdAt"])
    .index("by_status_time", ["status", "createdAt"])
    .index("by_ref", ["ref"]),

  plans: defineTable({
    familyId: v.string(),            // stable id across versions
    version: v.number(),
    isLatest: v.boolean(),
    service,
    tier: v.string(),                // "Growth"
    name: v.string(),
    slug: v.string(),
    description: v.optional(v.string()),
    rateBps: v.number(),             // basis points per ratePeriod: 1.4% = 140
    ratePeriod,
    termValue: v.number(),
    termUnit,
    minCents: v.number(),
    maxCents: v.number(),
    payoutFrequency,
    isPopular: v.boolean(),
    allowAutoReinvest: v.boolean(),
    status: v.union(v.literal("active"), v.literal("hidden"), v.literal("retired")),
    sortOrder: v.number(),
    createdBy: v.id("users"),
    createdAt: v.number(),
  })
    .index("by_family_version", ["familyId", "version"])
    .index("by_latest_status", ["isLatest", "status", "service", "sortOrder"])
    .index("by_slug", ["slug"]),

  investments: defineTable({
    userId: v.id("users"),
    ref: v.string(),                 // INV-000310
    planId: v.id("plans"),           // exact version purchased
    planFamilyId: v.string(),
    terms: v.object({                // snapshot — never read live plan for maths
      name: v.string(), tier: v.string(), service: v.string(),
      rateBps: v.number(), ratePeriod: v.string(), termValue: v.number(), termUnit: v.string(),
      payoutFrequency: v.string(),
    }),
    principalCents: v.number(),
    expectedTotalEarningsCents: v.number(),
    paidEarningsCents: v.number(),
    payoutsTotal: v.number(),
    payoutsMade: v.number(),
    autoReinvest: v.boolean(),
    status: v.union(v.literal("active"), v.literal("matured"), v.literal("reinvested"), v.literal("cancelled")),
    startAt: v.number(),
    endAt: v.number(),
    nextPayoutAt: v.optional(v.number()),
    reinvestedIntoId: v.optional(v.id("investments")),
    reinvestedFromId: v.optional(v.id("investments")),
    cancelledReason: v.optional(v.string()),
    createdAt: v.number(),
  })
    .index("by_user_status", ["userId", "status", "createdAt"])
    .index("by_status_nextPayout", ["status", "nextPayoutAt"])
    .index("by_status_end", ["status", "endAt"])
    .index("by_plan", ["planFamilyId", "status"])
    .index("by_ref", ["ref"]),

  payouts: defineTable({
    investmentId: v.id("investments"),
    userId: v.id("users"),
    index: v.number(),               // 1..payoutsTotal
    amountCents: v.number(),
    scheduledFor: v.number(),
    paidAt: v.number(),
  }).index("by_investment", ["investmentId", "index"]),

  referralRewards: defineTable({
    referrerId: v.id("users"),
    referredUserId: v.id("users"),
    depositId: v.id("deposits"),
    percentBps: v.number(),
    amountCents: v.number(),
    createdAt: v.number(),
  })
    .index("by_referrer", ["referrerId", "createdAt"])
    .index("by_referred", ["referredUserId"]),

  adjustments: defineTable({
    userId: v.id("users"),
    ref: v.string(),                 // ADJ-000012
    bucket: v.union(v.literal("available"), v.literal("earnings")),
    direction: v.union(v.literal("credit"), v.literal("debit")),
    amountCents: v.number(),
    reason: v.string(),              // required, min 10 chars
    notifyUser: v.boolean(),
    userFacingNote: v.optional(v.string()), // what the user sees in their transaction list
    adminId: v.id("users"),
    createdAt: v.number(),
  }).index("by_user", ["userId", "createdAt"]),

  // BACKEND-ONLY. No public query reads this table. Ever.
  auditLogs: defineTable({
    actorId: v.optional(v.id("users")),   // admin or user; undefined = system
    actorRole: v.union(v.literal("admin"), v.literal("user"), v.literal("system")),
    action: v.string(),                   // "deposit.approve", "balance.adjust", "plan.update", ...
    targetTable: v.optional(v.string()),
    targetId: v.optional(v.string()),
    subjectUserId: v.optional(v.id("users")),
    reason: v.optional(v.string()),
    before: v.optional(v.any()),
    after: v.optional(v.any()),
    meta: v.optional(v.any()),            // ip/userAgent if available, campaign id, etc.
    createdAt: v.number(),
  })
    .index("by_time", ["createdAt"])
    .index("by_subject", ["subjectUserId", "createdAt"])
    .index("by_action", ["action", "createdAt"]),

  tickets: defineTable({
    userId: v.id("users"),
    number: v.number(),                   // shown as T-1042
    subject: v.string(),
    category: v.union(v.literal("account"), v.literal("verification"), v.literal("deposits"), v.literal("withdrawals"), v.literal("plans"), v.literal("other")),
    status: v.union(v.literal("open"), v.literal("answered"), v.literal("closed")),
    priority: v.union(v.literal("low"), v.literal("normal"), v.literal("high")),
    lastMessageAt: v.number(),
    unreadForUser: v.boolean(),
    unreadForAdmin: v.boolean(),
    createdAt: v.number(),
  })
    .index("by_user", ["userId", "lastMessageAt"])
    .index("by_status", ["status", "lastMessageAt"])
    .index("by_number", ["number"]),

  ticketMessages: defineTable({
    ticketId: v.id("tickets"),
    authorId: v.id("users"),
    authorRole: v.union(v.literal("user"), v.literal("admin")),
    body: v.string(),
    attachmentIds: v.array(v.id("_storage")),
    createdAt: v.number(),
  }).index("by_ticket", ["ticketId", "createdAt"]),

  notifications: defineTable({
    userId: v.id("users"),
    kind: v.string(),                     // "deposit.approved" ...
    title: v.string(),
    body: v.string(),
    href: v.optional(v.string()),
    readAt: v.optional(v.number()),
    createdAt: v.number(),
  }).index("by_user_time", ["userId", "createdAt"]).index("by_user_unread", ["userId", "readAt"]),

  emailCampaigns: defineTable({
    subject: v.string(),
    preheader: v.optional(v.string()),
    bodyJson: v.any(),                    // TipTap JSON (rendered to React Email blocks)
    ctaLabel: v.optional(v.string()),
    ctaUrl: v.optional(v.string()),
    audience: v.union(
      v.object({ kind: v.literal("user"), userId: v.id("users") }),
      v.object({ kind: v.literal("all") }),
      v.object({ kind: v.literal("segment"), segment: v.union(v.literal("kyc_approved"), v.literal("kyc_pending"), v.literal("active_investors"), v.literal("no_deposits")) }),
    ),
    status: v.union(v.literal("draft"), v.literal("scheduled"), v.literal("sending"), v.literal("sent"), v.literal("failed"), v.literal("cancelled")),
    scheduledFor: v.optional(v.number()),
    recipientCount: v.number(),
    sentCount: v.number(),
    failedCount: v.number(),
    skippedCount: v.number(),             // opted out of announcements
    createdBy: v.id("users"),
    sentAt: v.optional(v.number()),
    createdAt: v.number(),
    updatedAt: v.number(),
  }).index("by_status_time", ["status", "scheduledFor"]).index("by_created", ["createdAt"]),

  emailDeliveries: defineTable({
    campaignId: v.optional(v.id("emailCampaigns")), // undefined for transactional
    userId: v.optional(v.id("users")),
    to: v.string(),
    template: v.string(),                 // "deposit.approved" | "campaign"
    resendId: v.optional(v.string()),
    status: v.union(v.literal("queued"), v.literal("sent"), v.literal("failed"), v.literal("skipped")),
    error: v.optional(v.string()),
    createdAt: v.number(),
  }).index("by_campaign", ["campaignId", "status"]).index("by_user", ["userId", "createdAt"]),

  settings: defineTable({
    key: v.literal("platform"),
    referralBps: v.number(),              // 500 = 5%
    requireTwoFactorForWithdrawals: v.boolean(),
    maintenanceMode: v.boolean(),
    maintenanceMessage: v.optional(v.string()),
    adminNotifyEmail: v.optional(v.string()),
    contact: v.object({ phone: v.string(), email: v.string(), whatsapp: v.string(), telegram: v.string(), address: v.string() }),
    company: v.object({ legalName: v.string(), rcNumber: v.string(), jurisdiction: v.string(), incorporatedOn: v.string(), regulator: v.string(), licenceNumber: v.string() }),
    showActivityFeed: v.boolean(),        // marketing section, off by default
    updatedAt: v.number(),
  }).index("by_key", ["key"]),

  counters: defineTable({ name: v.string(), value: v.number() }).index("by_name", ["name"]),

  newsletterSubscribers: defineTable({ email: v.string(), createdAt: v.number() }).index("by_email", ["email"]),

  contactMessages: defineTable({
    name: v.string(), email: v.string(), phone: v.optional(v.string()),
    subject: v.string(), message: v.string(),
    ipHash: v.optional(v.string()), handled: v.boolean(), createdAt: v.number(),
  }).index("by_handled", ["handled", "createdAt"]),

  dailySnapshots: defineTable({
    day: v.string(),                      // "2026-12-16"
    newUsers: v.number(), kycApproved: v.number(),
    depositsCents: v.number(), withdrawalsCents: v.number(), earningsCents: v.number(),
    aumCents: v.number(),
  }).index("by_day", ["day"]),
});
```

## 2. Enum display labels

| value | label |
|---|---|
| service `crypto` | Crypto |
| `forex` | Forex |
| `metals` | Metals |
| `energy` | Energy |
| `real_estate` | Real estate |
| `ev_charging` | EV charging spots |
| `retirement` | Retirement |
| deposit `pending` | Pending |
| deposit `deposited` | Deposited |
| withdrawal `completed` | Completed |
| ledger `earning` | Earnings |
| ledger `maturity_release` | Principal released |
| ledger `admin_credit` / `admin_debit` | Balance adjustment |

## 3. Service accent colours

| service | colour token |
|---|---|
| crypto | `--mv-ember` #FF4D5E |
| metals | `--mv-gold` #E8B86B |
| forex | `--mv-blue` #7AA2FF |
| real_estate | `--mv-violet` #C08BFF |
| ev_charging | `--mv-signal` #3DDC97 |
| energy | `--mv-amber` #F7A23B |
| retirement | `--mv-teal` #5CC8D6 |

## 4. Reference formats

`convex/lib/refs.ts → nextRef(ctx, prefix)` increments `counters[prefix]` and returns `${prefix}-${String(n).padStart(6,"0")}`. Prefixes: `DEP`, `WDR`, `INV`, `ERN`, `MAT`, `RIN`, `REF`, `ADJ`, `CAN`. User public ref `MV-` + 6 digits. Ticket numbers start at 1001.
