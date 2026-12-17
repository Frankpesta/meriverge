import { errorInfo } from "./errors";

/**
 * Convex Auth errors reach the browser through the Next.js auth proxy as plain messages (ConvexError data is
 * lost on the way), so map them here. Wrong credentials stay deliberately vague (no hint which part was wrong);
 * everything else says what actually happened instead of a misleading "incorrect password" (D63).
 */
export function authErrorMessage(err: unknown): string {
  const info = errorInfo(err);
  if (info.code) return info.message;
  const raw = err instanceof Error ? err.message : String(err ?? "");
  if (/InvalidSecret|InvalidAccountId|Invalid credentials/i.test(raw)) return "Incorrect email or password.";
  if (/TooManyFailedAttempts/i.test(raw)) return "Too many failed attempts. Wait an hour, or reset your password.";
  const embedded = /\{"code":"[A-Z_]+","message":"([^"]+)"\}/.exec(raw);
  if (embedded) return embedded[1];
  if (/Failed to fetch|NetworkError|network/i.test(raw)) return "We couldn't reach the server. Check your connection and try again.";
  return "We couldn't sign you in just now. Please try again.";
}
