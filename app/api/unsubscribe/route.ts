import { NextResponse, type NextRequest } from "next/server";

// docs/09 §5 one-click unsubscribe. Accepts both the /unsubscribe page's confirm form and RFC 8058 one-click POSTs
// from mail clients, and forwards { u, t } to the Convex HTTP action, which checks the HMAC and updates prefs.
export async function POST(request: NextRequest) {
  const url = new URL(request.url);
  let u = url.searchParams.get("u") ?? "";
  let t = url.searchParams.get("t") ?? "";
  let fromPage = false;
  const type = request.headers.get("content-type") ?? "";
  if (type.includes("application/x-www-form-urlencoded") || type.includes("multipart/form-data")) {
    const form = await request.formData();
    fromPage = form.get("source") === "page";
    u = String(form.get("u") ?? u);
    t = String(form.get("t") ?? t);
  }
  const site = process.env.NEXT_PUBLIC_CONVEX_SITE_URL;
  let ok = false;
  if (site && u && t) {
    const res = await fetch(`${site}/unsubscribe`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ u, t }), cache: "no-store" });
    ok = res.ok;
  }
  if (fromPage) return NextResponse.redirect(new URL(`/unsubscribe?status=${ok ? "done" : "invalid"}`, request.url), 303);
  return NextResponse.json({ ok }, { status: ok ? 200 : 400 });
}
