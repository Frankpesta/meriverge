import { ConvexError } from "convex/values";

// docs/04-business-logic.md §17. Client-side friendly messages live in lib/errors.ts.
export const ERROR_CODES = [
  "UNAUTHENTICATED",
  "FORBIDDEN",
  "EMAIL_NOT_VERIFIED",
  "TWO_FACTOR_REQUIRED",
  "TWO_FACTOR_INVALID",
  "TWO_FACTOR_SETUP_REQUIRED",
  "KYC_REQUIRED",
  "SUSPENDED",
  "MAINTENANCE",
  "INVALID_STATE",
  "INSUFFICIENT_FUNDS",
  "BELOW_MINIMUM",
  "ABOVE_MAXIMUM",
  "TX_HASH_USED",
  "INVALID_ADDRESS",
  "INVALID_FILE",
  "RATE_LIMITED",
  "NOT_FOUND",
  "VALIDATION",
  "CAPTCHA_FAILED",
  "SESSION_EXPIRED",
] as const;

export type ErrorCode = (typeof ERROR_CODES)[number];

export type AppErrorData = { code: ErrorCode; message: string };

/** Throw a typed application error. The message is shown to the user in a toast. */
export function fail(code: ErrorCode, message: string): never {
  throw new ConvexError<AppErrorData>({ code, message });
}

export function isAppError(e: unknown): e is ConvexError<AppErrorData> {
  return (
    e instanceof ConvexError &&
    typeof e.data === "object" &&
    e.data !== null &&
    "code" in e.data &&
    typeof (e.data as { code: unknown }).code === "string"
  );
}
