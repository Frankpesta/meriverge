import { defineSchema, defineTable } from "convex/server";
import { authTables } from "@convex-dev/auth/server";
import { v } from "convex/values";
import {
  vAdjustmentBucket,
  vAuditActorRole,
  vCampaignAudience,
  vCampaignStatus,
  vDepositStatus,
  vIdDocType,
  vAddressDocType,
  vInvestmentStatus,
  vKycStatus,
  vLedgerType,
  vPayoutFrequency,
  vPlanStatus,
  vRatePeriod,
  vRole,
  vService,
  vTermUnit,
  vTicketCategory,
  vTicketPriority,
  vTicketStatus,
  vUserStatus,
  vWithdrawalStatus,
  vEmailDeliveryStatus,
} from "./lib/validators";

// Source of truth: docs/03-data-model.md §1. Additions are recorded in docs/DECISIONS.md.
// All money fields are integer cents (v.number() + Number.isSafeInteger asserted in lib/money.ts).
export default defineSchema({
  ...authTables,

  users: defineTable({
    // Convex Auth fields
    email: v.optional(v.string()),
    emailVerificationTime: v.optional(v.number()),
    phoneVerificationTime: v.optional(v.number()),
    isAnonymous: v.optional(v.boolean()),
    name: v.optional(v.string()),
    image: v.optional(v.string()),
    // Meriverge fields
    firstName: v.optional(v.string()),
    lastName: v.optional(v.string()),
    phone: v.optional(v.string()),
    country: v.optional(v.string()), // ISO-3166 alpha-2
    role: v.optional(vRole), // default "user"
    status: v.optional(vUserStatus), // default "active"
    suspendedReason: v.optional(v.string()),
    suspendedReasonVisible: v.optional(v.boolean()),
    kycStatus: v.optional(vKycStatus), // default "not_submitted"
    kycApprovedAt: v.optional(v.number()),
    referralCode: v.optional(v.string()),
    referredBy: v.optional(v.id("users")),
    twoFactorEnabled: v.optional(v.boolean()),
    twoFactorSecretEnc: v.optional(v.string()), // never returned to clients
    twoFactorPendingSecretEnc: v.optional(v.string()),
    twoFactorRecoveryHashes: v.optional(v.array(v.string())),
    twoFactorLastTimeStep: v.optional(v.number()), // TOTP replay protection (D23)
    emailPrefs: v.optional(v.object({ earnings: v.boolean(), announcements: v.boolean() })),
    lastSeenAt: v.optional(v.number()),
    publicRef: v.optional(v.string()), // "MV-104233"
    searchText: v.optional(v.string()), // D8: lower-cased name + email + publicRef
    welcomeSentAt: v.optional(v.number()), // account.welcome sent once, on first verification
  })
    .index("email", ["email"])
    .index("phone", ["phone"])
    .index("by_referralCode", ["referralCode"])
    .index("by_publicRef", ["publicRef"])
    .index("by_role", ["role"])
    .index("by_kycStatus", ["kycStatus"])
    .index("by_status", ["status"])
    .index("by_referredBy", ["referredBy"])
    .index("by_kycApprovedAt", ["kycApprovedAt"])
    .searchIndex("search_users", {
      searchField: "searchText",
      filterFields: ["kycStatus", "status", "role"],
    }),

  sessionFlags: defineTable({
    sessionId: v.id("authSessions"),
    userId: v.id("users"),
    twoFactorVerifiedAt: v.optional(v.number()),
    keepSignedIn: v.boolean(),
    expiresAt: v.optional(v.number()), // D10: set when keepSignedIn is false (24 h)
    userAgent: v.optional(v.string()),
    ipCountry: v.optional(v.string()),
    createdAt: v.number(),
  })
    .index("by_session", ["sessionId"])
    .index("by_user", ["userId"]),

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
  })
    .index("by_user", ["userId"])
    .index("by_invested", ["investedCents"]),

  ledgerEntries: defineTable({
    userId: v.id("users"),
    ref: v.string(),
    type: vLedgerType,
    dAvailable: v.number(),
    dEarnings: v.number(),
    dInvested: v.number(),
    dPendingWithdrawal: v.number(),
    after: v.object({
      available: v.number(),
      earnings: v.number(),
      invested: v.number(),
      pendingWithdrawal: v.number(),
    }),
    depositId: v.optional(v.id("deposits")),
    withdrawalId: v.optional(v.id("withdrawals")),
    investmentId: v.optional(v.id("investments")),
    payoutId: v.optional(v.id("payouts")),
    adjustmentId: v.optional(v.id("adjustments")),
    referralRewardId: v.optional(v.id("referralRewards")),
    description: v.string(),
    createdBy: v.optional(v.id("users")),
    createdAt: v.number(),
  })
    .index("by_user_time", ["userId", "createdAt"])
    .index("by_user_type_time", ["userId", "type", "createdAt"])
    .index("by_ref", ["ref"])
    .index("by_type_time", ["type", "createdAt"])
    .index("by_time", ["createdAt"])
    .index("by_investment", ["investmentId", "createdAt"]),

  kycSubmissions: defineTable({
    userId: v.id("users"),
    idDocType: vIdDocType,
    idDocNumber: v.string(),
    idFrontId: v.id("_storage"),
    idBackId: v.optional(v.id("_storage")),
    addressDocType: vAddressDocType,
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
    coin: v.string(),
    network: v.string(),
    networkKey: v.string(),
    address: v.string(),
    label: v.optional(v.string()),
    isActive: v.boolean(),
    minDepositCents: v.number(),
    minWithdrawalCents: v.number(),
    withdrawalFeeCents: v.number(),
    withdrawalsEnabled: v.boolean(),
    sortOrder: v.number(),
    deletedAt: v.optional(v.number()),
    createdAt: v.number(),
    updatedAt: v.number(),
  }).index("by_active", ["isActive", "sortOrder"]),

  deposits: defineTable({
    userId: v.id("users"),
    ref: v.string(),
    walletId: v.id("wallets"),
    coin: v.string(),
    network: v.string(),
    networkKey: v.string(),
    walletAddress: v.string(),
    claimedCents: v.number(),
    creditedCents: v.optional(v.number()),
    txHash: v.string(),
    txHashKey: v.string(),
    screenshotId: v.optional(v.id("_storage")),
    status: vDepositStatus,
    rejectionReason: v.optional(v.string()),
    reviewedBy: v.optional(v.id("users")),
    reviewedAt: v.optional(v.number()),
    adminNote: v.optional(v.string()),
    createdAt: v.number(),
  })
    .index("by_user_time", ["userId", "createdAt"])
    .index("by_user_status", ["userId", "status"])
    .index("by_status_time", ["status", "createdAt"])
    .index("by_wallet", ["walletId", "status"])
    .index("by_txHashKey", ["txHashKey"])
    .index("by_ref", ["ref"]),

  withdrawals: defineTable({
    userId: v.id("users"),
    ref: v.string(),
    walletId: v.id("wallets"),
    coin: v.string(),
    network: v.string(),
    networkKey: v.string(),
    destinationAddress: v.string(),
    amountCents: v.number(),
    feeCents: v.number(),
    netCents: v.number(),
    fromEarningsCents: v.number(),
    fromAvailableCents: v.number(),
    status: vWithdrawalStatus,
    payoutTxHash: v.optional(v.string()),
    rejectionReason: v.optional(v.string()),
    processedBy: v.optional(v.id("users")),
    processedAt: v.optional(v.number()),
    adminNote: v.optional(v.string()),
    createdAt: v.number(),
  })
    .index("by_user_time", ["userId", "createdAt"])
    .index("by_user_status", ["userId", "status"])
    .index("by_status_time", ["status", "createdAt"])
    .index("by_ref", ["ref"]),

  plans: defineTable({
    familyId: v.string(),
    version: v.number(),
    isLatest: v.boolean(),
    service: vService,
    tier: v.string(),
    name: v.string(),
    slug: v.string(),
    description: v.optional(v.string()),
    rateBps: v.number(),
    ratePeriod: vRatePeriod,
    termValue: v.number(),
    termUnit: vTermUnit,
    minCents: v.number(),
    maxCents: v.number(),
    payoutFrequency: vPayoutFrequency,
    isPopular: v.boolean(),
    allowAutoReinvest: v.boolean(),
    status: vPlanStatus,
    sortOrder: v.number(),
    createdBy: v.id("users"),
    createdAt: v.number(),
  })
    .index("by_family_version", ["familyId", "version"])
    .index("by_latest_status", ["isLatest", "status", "service", "sortOrder"])
    .index("by_slug", ["slug"]),

  investments: defineTable({
    userId: v.id("users"),
    ref: v.string(),
    planId: v.id("plans"),
    planFamilyId: v.string(),
    terms: v.object({
      name: v.string(),
      tier: v.string(),
      service: vService,
      rateBps: v.number(),
      ratePeriod: vRatePeriod,
      termValue: v.number(),
      termUnit: vTermUnit,
      payoutFrequency: vPayoutFrequency,
    }),
    principalCents: v.number(),
    expectedTotalEarningsCents: v.number(),
    paidEarningsCents: v.number(),
    payoutsTotal: v.number(),
    payoutsMade: v.number(),
    autoReinvest: v.boolean(),
    status: vInvestmentStatus,
    startAt: v.number(),
    endAt: v.number(),
    nextPayoutAt: v.optional(v.number()),
    reinvestedIntoId: v.optional(v.id("investments")),
    reinvestedFromId: v.optional(v.id("investments")),
    cancelledReason: v.optional(v.string()),
    createdAt: v.number(),
  })
    .index("by_user_status", ["userId", "status", "createdAt"])
    .index("by_user_time", ["userId", "createdAt"])
    .index("by_status_nextPayout", ["status", "nextPayoutAt"])
    .index("by_status_end", ["status", "endAt"])
    .index("by_plan", ["planFamilyId", "status"])
    .index("by_ref", ["ref"]),

  payouts: defineTable({
    investmentId: v.id("investments"),
    userId: v.id("users"),
    index: v.number(),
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
    ref: v.string(),
    bucket: vAdjustmentBucket,
    direction: v.union(v.literal("credit"), v.literal("debit")),
    amountCents: v.number(),
    reason: v.string(), // internal, never shown to users
    notifyUser: v.boolean(),
    userFacingNote: v.optional(v.string()),
    adminId: v.id("users"),
    createdAt: v.number(),
  }).index("by_user", ["userId", "createdAt"]),

  // BACKEND-ONLY. No public query reads this table. Ever. (tests/unit/auditLogs.test.ts enforces it)
  auditLogs: defineTable({
    actorId: v.optional(v.id("users")),
    actorRole: vAuditActorRole,
    action: v.string(),
    targetTable: v.optional(v.string()),
    targetId: v.optional(v.string()),
    subjectUserId: v.optional(v.id("users")),
    reason: v.optional(v.string()),
    before: v.optional(v.any()),
    after: v.optional(v.any()),
    meta: v.optional(v.any()),
    createdAt: v.number(),
  })
    .index("by_time", ["createdAt"])
    .index("by_subject", ["subjectUserId", "createdAt"])
    .index("by_action", ["action", "createdAt"]),

  tickets: defineTable({
    userId: v.id("users"),
    number: v.number(),
    subject: v.string(),
    category: vTicketCategory,
    status: vTicketStatus,
    priority: vTicketPriority,
    relatedRef: v.optional(v.string()),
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
    kind: v.string(),
    title: v.string(),
    body: v.string(),
    href: v.optional(v.string()),
    readAt: v.optional(v.number()),
    createdAt: v.number(),
  })
    .index("by_user_time", ["userId", "createdAt"])
    .index("by_user_unread", ["userId", "readAt"]),

  emailCampaigns: defineTable({
    subject: v.string(),
    preheader: v.optional(v.string()),
    bodyJson: v.any(),
    ctaLabel: v.optional(v.string()),
    ctaUrl: v.optional(v.string()),
    audience: vCampaignAudience,
    status: vCampaignStatus,
    scheduledFor: v.optional(v.number()),
    recipientCount: v.number(),
    sentCount: v.number(),
    failedCount: v.number(),
    skippedCount: v.number(),
    createdBy: v.id("users"),
    sentAt: v.optional(v.number()),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_status_time", ["status", "scheduledFor"])
    .index("by_created", ["createdAt"]),

  emailDeliveries: defineTable({
    campaignId: v.optional(v.id("emailCampaigns")),
    userId: v.optional(v.id("users")),
    to: v.string(),
    template: v.string(),
    resendId: v.optional(v.string()),
    status: vEmailDeliveryStatus,
    error: v.optional(v.string()),
    createdAt: v.number(),
  })
    .index("by_campaign", ["campaignId", "status"])
    .index("by_user", ["userId", "createdAt"]),

  settings: defineTable({
    key: v.literal("platform"),
    referralBps: v.number(),
    requireTwoFactorForWithdrawals: v.boolean(),
    maintenanceMode: v.boolean(),
    maintenanceMessage: v.optional(v.string()),
    adminNotifyEmail: v.optional(v.string()),
    depositReviewHours: v.number(), // "Usually reviewed within [X] hours" (default 24)
    contact: v.object({
      phone: v.string(),
      email: v.string(),
      whatsapp: v.string(),
      telegram: v.string(),
      address: v.string(),
    }),
    company: v.object({
      legalName: v.string(),
      rcNumber: v.string(),
      jurisdiction: v.string(),
      incorporatedOn: v.string(),
      regulator: v.string(),
      licenceNumber: v.string(),
    }),
    showActivityFeed: v.boolean(),
    updatedAt: v.number(),
  }).index("by_key", ["key"]),

  // D27: every uploaded file is registered to its uploader; domain mutations attach it exactly once.
  uploads: defineTable({
    storageId: v.id("_storage"),
    ownerId: v.id("users"),
    purpose: v.union(v.literal("kyc"), v.literal("deposit"), v.literal("ticket")),
    attachedTo: v.optional(v.string()), // "kycSubmissions:<id>" etc.
    createdAt: v.number(),
  })
    .index("by_storage", ["storageId"])
    .index("by_attached_created", ["attachedTo", "createdAt"]),

  counters: defineTable({ name: v.string(), value: v.number() }).index("by_name", ["name"]),

  newsletterSubscribers: defineTable({ email: v.string(), createdAt: v.number() }).index("by_email", [
    "email",
  ]),

  contactMessages: defineTable({
    name: v.string(),
    email: v.string(),
    phone: v.optional(v.string()),
    subject: v.string(),
    message: v.string(),
    ipHash: v.optional(v.string()),
    handled: v.boolean(),
    createdAt: v.number(),
  }).index("by_handled", ["handled", "createdAt"]),

  dailySnapshots: defineTable({
    day: v.string(),
    newUsers: v.number(),
    kycApproved: v.number(),
    depositsCents: v.number(),
    withdrawalsCents: v.number(),
    earningsCents: v.number(),
    aumCents: v.number(),
  }).index("by_day", ["day"]),

  // D50: platform-wide totals, recomputed from `balances` by a cron; the overview adds ledger deltas since `asOf`.
  platformTotals: defineTable({
    key: v.literal("platform"),
    asOf: v.number(),
    users: v.number(),
    depositedCents: v.number(),
    withdrawnCents: v.number(),
    earningsCents: v.number(),
    aumCents: v.number(),
  }).index("by_key", ["key"]),
});
