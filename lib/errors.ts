import { ConvexError } from "convex/values";
import { toast } from "sonner";
import type { ErrorCode } from "@/convex/lib/errors";

// Friendly fallbacks per code (docs/04 §17). Server messages win when present.
const FALLBACK: Record<ErrorCode, string> = {
  UNAUTHENTICATED: "Please sign in to continue.",
  FORBIDDEN: "You don't have access to that.",
  EMAIL_NOT_VERIFIED: "Please verify your email address first.",
  TWO_FACTOR_REQUIRED: "Enter your two-factor code to continue.",
  TWO_FACTOR_INVALID: "That code didn't work. Check your authenticator and try again.",
  TWO_FACTOR_SETUP_REQUIRED: "Set up two-factor authentication to continue.",
  KYC_REQUIRED: "Complete identity verification to use this feature.",
  SUSPENDED: "Your account is suspended. Please contact support.",
  MAINTENANCE: "We're doing some maintenance. Please try again shortly.",
  INVALID_STATE: "This item has already been processed. Refresh to see its latest status.",
  INSUFFICIENT_FUNDS: "You don't have enough funds for this.",
  BELOW_MINIMUM: "The amount is below the minimum.",
  ABOVE_MAXIMUM: "The amount is above the maximum.",
  TX_HASH_USED: "This transaction hash has already been submitted.",
  INVALID_ADDRESS: "That address isn't valid for the selected network.",
  INVALID_FILE: "That file type or size isn't supported.",
  RATE_LIMITED: "Too many attempts. Please wait a moment and try again.",
  NOT_FOUND: "We couldn't find that.",
  VALIDATION: "Please check the form and try again.",
  CAPTCHA_FAILED: "The security check failed. Please try again.",
  SESSION_EXPIRED: "Your session has expired. Please sign in again.",
};

export function errorInfo(error: unknown): { code?: ErrorCode; message: string } {
  if (error instanceof ConvexError && typeof error.data === "object" && error.data !== null) {
    const data = error.data as { code?: ErrorCode; message?: string };
    return { code: data.code, message: data.message || (data.code ? FALLBACK[data.code] : FALLBACK.VALIDATION) };
  }
  // Convex Auth's own errors arrive as plain errors with redacted messages in production.
  const raw = error instanceof Error ? error.message : "";
  if (/InvalidSecret|Invalid credentials|InvalidAccountId/i.test(raw)) {
    return { message: "Incorrect email or password." };
  }
  if (/Invalid code|Could not verify code/i.test(raw)) return { message: "That code is incorrect or has expired." };
  if (/TooManyFailedAttempts|rate/i.test(raw)) return { code: "RATE_LIMITED", message: FALLBACK.RATE_LIMITED };
  if (/already exists/i.test(raw)) return { message: "An account with this email already exists. Try signing in." };
  return { message: "Something went wrong. Please try again." };
}

/** Rule: errors are shown as toasts with the server's message. */
export function toastError(error: unknown): void {
  toast.error(errorInfo(error).message);
}
