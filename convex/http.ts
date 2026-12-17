import { httpRouter } from "convex/server";
import type { Id } from "./_generated/dataModel";
import { internal } from "./_generated/api";
import { env, httpAction } from "./_generated/server";
import { auth } from "./auth";
import { verifyUnsub } from "./lib/unsub";

const http = httpRouter();

auth.addHttpRoutes(http);

// ── Private files (docs/10-security.md §3) ─────────────────────────────────────────────────────────────
// GET /files/<storageId> with `Authorization: Bearer <Convex Auth JWT>`. Storage URLs from ctx.storage.getUrl
// never expire, so private files (KYC, deposit screenshots, ticket attachments) are only served here, after
// files.authorizeRead checks the caller. The client turns the response into a short-lived blob: URL.

function corsHeaders(): Record<string, string> {
  return {
    "Access-Control-Allow-Origin": env.SITE_URL.replace(/\/$/, ""),
    "Access-Control-Allow-Methods": "GET, OPTIONS",
    "Access-Control-Allow-Headers": "Authorization",
    "Access-Control-Max-Age": "600",
    Vary: "Origin",
  };
}

http.route({
  pathPrefix: "/files/",
  method: "OPTIONS",
  handler: httpAction(async () => new Response(null, { status: 204, headers: corsHeaders() })),
});

http.route({
  pathPrefix: "/files/",
  method: "GET",
  handler: httpAction(async (ctx, request) => {
    const storageId = new URL(request.url).pathname.slice("/files/".length) as Id<"_storage">;
    const denied = () => new Response("Not found", { status: 404, headers: corsHeaders() });
    if (!/^[a-z0-9]{20,64}$/i.test(storageId)) return denied();
    let access: { contentType: string } | null = null;
    try {
      access = await ctx.runQuery(internal.files.authorizeRead, { storageId });
    } catch {
      return denied(); // unauthenticated / not allowed — don't reveal which
    }
    if (access === null) return denied();
    const blob = await ctx.storage.get(storageId);
    if (blob === null) return denied();
    return new Response(blob, {
      status: 200,
      headers: {
        ...corsHeaders(),
        "Content-Type": access.contentType,
        "Content-Disposition": "inline",
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  }),
});

// ── One-click unsubscribe (docs/09 §5) ────────────────────────────────────────────────────────────────
// POST /unsubscribe with form or JSON body { u, t }. Called by the site's /unsubscribe page and by mail clients
// via the List-Unsubscribe-Post header (through the site's /api/unsubscribe route). Only flips announcements.
http.route({
  path: "/unsubscribe",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    let u = "";
    let t = "";
    const type = request.headers.get("content-type") ?? "";
    if (type.includes("application/json")) {
      const body = (await request.json().catch(() => ({}))) as { u?: unknown; t?: unknown };
      u = typeof body.u === "string" ? body.u : "";
      t = typeof body.t === "string" ? body.t : "";
    } else {
      const url = new URL(request.url);
      u = url.searchParams.get("u") ?? "";
      t = url.searchParams.get("t") ?? "";
    }
    const bad = () => new Response(JSON.stringify({ ok: false }), { status: 400, headers: { "Content-Type": "application/json" } });
    if (!/^[a-z0-9]{20,64}$/i.test(u) || t.length < 20 || t.length > 100) return bad();
    if (!(await verifyUnsub(env.EMAIL_UNSUB_SECRET, u, t))) return bad();
    const ok = await ctx.runMutation(internal.admin.emails.unsubscribe, { userId: u as Id<"users"> });
    return ok ? new Response(JSON.stringify({ ok: true }), { status: 200, headers: { "Content-Type": "application/json" } }) : bad();
  }),
});

export default http;
