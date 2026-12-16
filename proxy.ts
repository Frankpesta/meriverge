import {
  convexAuthNextjsMiddleware,
  createRouteMatcher,
  nextjsMiddlewareRedirect,
} from "@convex-dev/auth/nextjs/server";
import { fetchQuery } from "convex/nextjs";
import { NextResponse } from "next/server";
import { api } from "@/convex/_generated/api";
import { adminGate, dashboardGate } from "@/lib/gate";

// docs/02-architecture.md §3 (Next 16 `proxy`, D3). Server-side gating with the full pathname; the same
// rules run reactively on the client (components/gates) and independently in every Convex function.
const isGuestOnly = createRouteMatcher(["/sign-in", "/sign-up"]);
const isDashboard = createRouteMatcher(["/dashboard(.*)"]);
const isAdmin = createRouteMatcher(["/admin(.*)"]);

async function fetchMe(token: string | undefined) {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      return await fetchQuery(api.users.me, {}, { token });
    } catch (err) {
      if (attempt === 1) console.warn("[proxy] users.me unavailable:", err instanceof Error ? err.message : err);
    }
  }
  return "unavailable" as const;
}

export default convexAuthNextjsMiddleware(
  async (request, { convexAuth }) => {
    const path = request.nextUrl.pathname;
    const protectedRoute = isDashboard(request) || isAdmin(request);
    if (!protectedRoute && !isGuestOnly(request)) return;

    const authed = await convexAuth.isAuthenticated();
    if (isGuestOnly(request)) {
      // Signed-in users skip the auth forms; the dashboard gate decides where they belong.
      // `expired=1` must reach /sign-in so the page can clear the stale session (D10).
      const expired = request.nextUrl.searchParams.get("expired") === "1";
      return authed && !expired ? nextjsMiddlewareRedirect(request, "/dashboard") : undefined;
    }
    if (!authed) {
      return nextjsMiddlewareRedirect(request, `/sign-in?next=${encodeURIComponent(path + request.nextUrl.search)}`);
    }

    const token = await convexAuth.getToken();
    const me = await fetchMe(token);
    // Convex unreachable (transient network error): let the page load. ClientGate applies the same rules once
    // the client connects, and every Convex function enforces access itself — the proxy is not the boundary.
    if (me === "unavailable") return;
    const result = isAdmin(request) ? adminGate(me, path) : dashboardGate(me, path);
    switch (result.kind) {
      case "ok":
        return;
      case "notFound":
        return NextResponse.rewrite(new URL("/not-found-admin", request.url), { status: 404 });
      case "redirect":
      case "signOut":
        return nextjsMiddlewareRedirect(request, result.kind === "signOut" ? `${result.to}&expired=1` : result.to);
    }
  },
  // Cookie lives 30 days; shorter "don't keep me signed in" sessions are enforced server-side (D10).
  { cookieConfig: { maxAge: 60 * 60 * 24 * 30 } },
);

export const config = {
  // Everything except static files and Next internals; includes /api/auth (Convex Auth's proxy route).
  matcher: ["/((?!.*\\..*|_next).*)", "/", "/(api|trpc)(.*)"],
};
