import { fail } from "./errors";

// Sign-up profile parsing (runs inside Convex Auth's Password provider) and user helpers.

export function normaliseEmail(value: unknown): string {
  if (typeof value !== "string") fail("VALIDATION", "Enter your email address.");
  const email = value.trim().toLowerCase();
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    fail("VALIDATION", "Enter a valid email address.");
  }
  return email;
}

function cleanName(value: unknown, label: string): string {
  if (typeof value !== "string") fail("VALIDATION", `Enter your ${label}.`);
  const name = value.trim().replace(/\s+/g, " ");
  if (name.length < 1 || name.length > 60) fail("VALIDATION", `Enter your ${label} (up to 60 characters).`);
  if (/[<>{}\\]/.test(name)) fail("VALIDATION", `Your ${label} contains characters we can't accept.`);
  return name;
}

export function parseSignUpProfile(params: Record<string, unknown>) {
  const email = normaliseEmail(params.email);
  const firstName = cleanName(params.firstName, "first name");
  const lastName = cleanName(params.lastName, "last name");

  const country = typeof params.country === "string" ? params.country.trim().toUpperCase() : "";
  if (!/^[A-Z]{2}$/.test(country)) fail("VALIDATION", "Choose your country.");

  const phone = typeof params.phone === "string" ? params.phone.replace(/[\s()-]/g, "") : "";
  if (!/^\+?[0-9]{7,15}$/.test(phone)) fail("VALIDATION", "Enter a valid phone number, including country code.");

  if (params.acceptTerms !== "true" && params.acceptTerms !== true) {
    fail("VALIDATION", "Please accept the terms to create an account.");
  }

  const referralCode =
    typeof params.referralCode === "string" && /^[A-Za-z0-9]{6,8}$/.test(params.referralCode.trim())
      ? params.referralCode.trim().toUpperCase()
      : undefined;

  // Extra keys (referralCode) are consumed by createOrUpdateUser and never stored as-is.
  return { email, firstName, lastName, country, phone, referralCode };
}

export function buildSearchText(u: { firstName?: string; lastName?: string; email?: string; publicRef?: string }) {
  return [u.firstName, u.lastName, u.email, u.publicRef].filter(Boolean).join(" ").toLowerCase();
}
