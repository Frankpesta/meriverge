// Password rules — docs/10-security.md §1 and docs/05 §20. Shared with the client strength meter.
export const MIN_PASSWORD_LENGTH = 12;

const COMMON = new Set([
  "password1234", "password12345", "password123456", "123456789012", "qwertyuiop12", "qwerty123456",
  "iloveyou1234", "welcome12345", "letmein12345", "admin1234567", "abc123456789", "passw0rd1234",
  "meriverge123", "meriverge1234", "football1234", "1q2w3e4r5t6y", "zaq12wsxcde3", "password!234",
]);

export function passwordClasses(pw: string): number {
  return [/[a-z]/, /[A-Z]/, /[0-9]/, /[^A-Za-z0-9]/].filter((re) => re.test(pw)).length;
}

/** Returns a problem message, or null when the password is acceptable. */
export function passwordProblem(pw: string): string | null {
  if (pw.length < MIN_PASSWORD_LENGTH) return `Use at least ${MIN_PASSWORD_LENGTH} characters.`;
  if (pw.length > 128) return "Use at most 128 characters.";
  if (passwordClasses(pw) < 3) return "Mix at least three of: lowercase, uppercase, numbers, symbols.";
  if (COMMON.has(pw.toLowerCase())) return "This password is too common. Choose another.";
  return null;
}

/** 0–4 score for the strength meter. */
export function passwordScore(pw: string): number {
  if (!pw) return 0;
  let score = Math.min(passwordClasses(pw), 3);
  if (pw.length >= MIN_PASSWORD_LENGTH) score += 1;
  if (passwordProblem(pw) !== null) score = Math.min(score, 2);
  return Math.min(score, 4);
}
