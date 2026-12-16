import { httpRouter } from "convex/server";
import type { Id } from "./_generated/dataModel";
import { internal } from "./_generated/api";
import { env, httpAction } from "./_generated/server";
import { auth } from "./auth";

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

export default http;
