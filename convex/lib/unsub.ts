// docs/09 §5: one-click unsubscribe links are HMAC-SHA256 signed with EMAIL_UNSUB_SECRET. Web Crypto works in
// both the Convex runtime (HTTP action verifies) and Node actions (dispatch signs).
const enc = new TextEncoder();

async function key(secret: string) {
  return await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
}

function b64url(buf: ArrayBuffer): string {
  let s = "";
  for (const b of new Uint8Array(buf)) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export async function signUnsub(secret: string, userId: string): Promise<string> {
  return b64url(await crypto.subtle.sign("HMAC", await key(secret), enc.encode(`unsub:${userId}`)));
}

export async function verifyUnsub(secret: string, userId: string, token: string): Promise<boolean> {
  const expected = await signUnsub(secret, userId);
  if (expected.length !== token.length) return false;
  let diff = 0;
  for (let i = 0; i < expected.length; i++) diff |= expected.charCodeAt(i) ^ token.charCodeAt(i);
  return diff === 0;
}

export function unsubscribeUrl(siteUrl: string, userId: string, token: string): string {
  return `${siteUrl.replace(/\/$/, "")}/unsubscribe?u=${encodeURIComponent(userId)}&t=${encodeURIComponent(token)}`;
}

/** For the List-Unsubscribe header: mail clients POST here (RFC 8058 one-click). */
export function oneClickUnsubscribeUrl(siteUrl: string, userId: string, token: string): string {
  return `${siteUrl.replace(/\/$/, "")}/api/unsubscribe?u=${encodeURIComponent(userId)}&t=${encodeURIComponent(token)}`;
}
