/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as account from "../account.js";
import type * as admin_dashboard from "../admin/dashboard.js";
import type * as admin_emails from "../admin/emails.js";
import type * as admin_emailsNode from "../admin/emailsNode.js";
import type * as admin_investments from "../admin/investments.js";
import type * as admin_kyc from "../admin/kyc.js";
import type * as admin_payments from "../admin/payments.js";
import type * as admin_plans from "../admin/plans.js";
import type * as admin_settings from "../admin/settings.js";
import type * as admin_support from "../admin/support.js";
import type * as admin_transactions from "../admin/transactions.js";
import type * as admin_users from "../admin/users.js";
import type * as admin_wallets from "../admin/wallets.js";
import type * as auth from "../auth.js";
import type * as crons from "../crons.js";
import type * as dashboard from "../dashboard.js";
import type * as deposits from "../deposits.js";
import type * as emails_data from "../emails/data.js";
import type * as emails_send from "../emails/send.js";
import type * as files from "../files.js";
import type * as http from "../http.js";
import type * as investments from "../investments.js";
import type * as kyc from "../kyc.js";
import type * as lib_adminLedger from "../lib/adminLedger.js";
import type * as lib_audit from "../lib/audit.js";
import type * as lib_auth from "../lib/auth.js";
import type * as lib_engine from "../lib/engine.js";
import type * as lib_errors from "../lib/errors.js";
import type * as lib_explorers from "../lib/explorers.js";
import type * as lib_feed from "../lib/feed.js";
import type * as lib_files from "../lib/files.js";
import type * as lib_labels from "../lib/labels.js";
import type * as lib_ledger from "../lib/ledger.js";
import type * as lib_money from "../lib/money.js";
import type * as lib_notify from "../lib/notify.js";
import type * as lib_password from "../lib/password.js";
import type * as lib_plans from "../lib/plans.js";
import type * as lib_portfolio from "../lib/portfolio.js";
import type * as lib_rateLimit from "../lib/rateLimit.js";
import type * as lib_referrals from "../lib/referrals.js";
import type * as lib_refs from "../lib/refs.js";
import type * as lib_schedule from "../lib/schedule.js";
import type * as lib_settings from "../lib/settings.js";
import type * as lib_support from "../lib/support.js";
import type * as lib_totp from "../lib/totp.js";
import type * as lib_turnstile from "../lib/turnstile.js";
import type * as lib_unsub from "../lib/unsub.js";
import type * as lib_users from "../lib/users.js";
import type * as lib_validators from "../lib/validators.js";
import type * as notifications from "../notifications.js";
import type * as plans from "../plans.js";
import type * as public_ from "../public.js";
import type * as referrals from "../referrals.js";
import type * as seed from "../seed.js";
import type * as sessions from "../sessions.js";
import type * as shell from "../shell.js";
import type * as support from "../support.js";
import type * as testing from "../testing.js";
import type * as transactions from "../transactions.js";
import type * as twoFactor from "../twoFactor.js";
import type * as twoFactorNode from "../twoFactorNode.js";
import type * as users from "../users.js";
import type * as wallets from "../wallets.js";
import type * as withdrawals from "../withdrawals.js";
import type * as withdrawalsNode from "../withdrawalsNode.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  account: typeof account;
  "admin/dashboard": typeof admin_dashboard;
  "admin/emails": typeof admin_emails;
  "admin/emailsNode": typeof admin_emailsNode;
  "admin/investments": typeof admin_investments;
  "admin/kyc": typeof admin_kyc;
  "admin/payments": typeof admin_payments;
  "admin/plans": typeof admin_plans;
  "admin/settings": typeof admin_settings;
  "admin/support": typeof admin_support;
  "admin/transactions": typeof admin_transactions;
  "admin/users": typeof admin_users;
  "admin/wallets": typeof admin_wallets;
  auth: typeof auth;
  crons: typeof crons;
  dashboard: typeof dashboard;
  deposits: typeof deposits;
  "emails/data": typeof emails_data;
  "emails/send": typeof emails_send;
  files: typeof files;
  http: typeof http;
  investments: typeof investments;
  kyc: typeof kyc;
  "lib/adminLedger": typeof lib_adminLedger;
  "lib/audit": typeof lib_audit;
  "lib/auth": typeof lib_auth;
  "lib/engine": typeof lib_engine;
  "lib/errors": typeof lib_errors;
  "lib/explorers": typeof lib_explorers;
  "lib/feed": typeof lib_feed;
  "lib/files": typeof lib_files;
  "lib/labels": typeof lib_labels;
  "lib/ledger": typeof lib_ledger;
  "lib/money": typeof lib_money;
  "lib/notify": typeof lib_notify;
  "lib/password": typeof lib_password;
  "lib/plans": typeof lib_plans;
  "lib/portfolio": typeof lib_portfolio;
  "lib/rateLimit": typeof lib_rateLimit;
  "lib/referrals": typeof lib_referrals;
  "lib/refs": typeof lib_refs;
  "lib/schedule": typeof lib_schedule;
  "lib/settings": typeof lib_settings;
  "lib/support": typeof lib_support;
  "lib/totp": typeof lib_totp;
  "lib/turnstile": typeof lib_turnstile;
  "lib/unsub": typeof lib_unsub;
  "lib/users": typeof lib_users;
  "lib/validators": typeof lib_validators;
  notifications: typeof notifications;
  plans: typeof plans;
  public: typeof public_;
  referrals: typeof referrals;
  seed: typeof seed;
  sessions: typeof sessions;
  shell: typeof shell;
  support: typeof support;
  testing: typeof testing;
  transactions: typeof transactions;
  twoFactor: typeof twoFactor;
  twoFactorNode: typeof twoFactorNode;
  users: typeof users;
  wallets: typeof wallets;
  withdrawals: typeof withdrawals;
  withdrawalsNode: typeof withdrawalsNode;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {
  rateLimiter: import("@convex-dev/rate-limiter/_generated/component.js").ComponentApi<"rateLimiter">;
};
