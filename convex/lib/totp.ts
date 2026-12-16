"use node";

import { createCipheriv, createDecipheriv, createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { generateSecret, generateURI, verify } from "otplib";

// TOTP helpers (docs/10-security.md §1). Node runtime only — import from "use node" files.
// Secrets are AES-256-GCM encrypted with TOTP_ENCRYPTION_KEY (32 bytes, base64) and never leave the server
// except the pending secret shown once during setup.

function key(b64: string): Buffer {
  const k = Buffer.from(b64, "base64");
  if (k.length !== 32) throw new Error("TOTP_ENCRYPTION_KEY must be 32 bytes (base64)");
  return k;
}

export function encryptSecret(secret: string, keyB64: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(keyB64), iv);
  const ct = Buffer.concat([cipher.update(secret, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return ["v1", iv.toString("base64"), tag.toString("base64"), ct.toString("base64")].join(":");
}

export function decryptSecret(payload: string, keyB64: string): string {
  const [version, iv, tag, ct] = payload.split(":");
  if (version !== "v1" || !iv || !tag || !ct) throw new Error("Unrecognised secret format");
  const decipher = createDecipheriv("aes-256-gcm", key(keyB64), Buffer.from(iv, "base64"));
  decipher.setAuthTag(Buffer.from(tag, "base64"));
  return Buffer.concat([decipher.update(Buffer.from(ct, "base64")), decipher.final()]).toString("utf8");
}

export function newTotpSecret(): string {
  return generateSecret();
}

export function totpUri(secret: string, email: string): string {
  return generateURI({ issuer: "Meriverge", label: email, secret });
}

/** ±1 step (30 s) tolerance; rejects codes at or before `afterTimeStep` (replay protection). */
export async function verifyTotp(
  secret: string,
  code: string,
  afterTimeStep?: number,
): Promise<{ valid: boolean; timeStep?: number }> {
  const token = code.replace(/\s/g, "");
  if (!/^\d{6}$/.test(token)) return { valid: false };
  const result = await verify({ secret, token, epochTolerance: 30, afterTimeStep });
  if (!result.valid) return { valid: false };
  return { valid: true, timeStep: "timeStep" in result ? (result.timeStep as number) : undefined };
}

const RECOVERY_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

/** 8 one-time recovery codes like "K7QM-3XPA". */
export function newRecoveryCodes(count = 8): string[] {
  return Array.from({ length: count }, () => {
    const bytes = randomBytes(8);
    const chars = Array.from(bytes, (b) => RECOVERY_ALPHABET[b % RECOVERY_ALPHABET.length]).join("");
    return `${chars.slice(0, 4)}-${chars.slice(4)}`;
  });
}

export function normaliseRecoveryCode(code: string): string {
  const c = code.toUpperCase().replace(/[^A-Z0-9]/g, "");
  return c.length === 8 ? `${c.slice(0, 4)}-${c.slice(4)}` : c;
}

export function hashRecoveryCode(code: string): string {
  return createHash("sha256").update(normaliseRecoveryCode(code)).digest("hex");
}

export function constantTimeIncludes(hashes: string[], candidate: string): string | null {
  const c = Buffer.from(candidate, "hex");
  for (const h of hashes) {
    const b = Buffer.from(h, "hex");
    if (b.length === c.length && timingSafeEqual(b, c)) return h;
  }
  return null;
}
