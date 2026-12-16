import {
  convexAuthNextjsMiddleware,
  createRouteMatcher,
  nextjsMiddlewareRedirect,
} from "@convex-dev/auth/nextjs/server";

// docs/02-architecture.md §3 (Next 16 `proxy`, D3). Fine-grained gating (verified → 2FA → suspended → KYC → role)
// happens in the dashboard/admin layouts and, independently, in every Convex function.
const isGuestOnly = createRouteMatcher(["/sign-in", "/sign-up"]);
const isProtected = createRouteMatcher(["/dashboard(.*)", "/admin(.*)"]);

export default convexAuthNextjsMiddleware(
  async (request, { convexAuth }) => {
    const authed = await convexAuth.isAuthenticated();
    if (isGuestOnly(request) && authed) {
      return nextjsMiddlewareRedirect(request, "/dashboard");
    }
    if (isProtected(request) && !authed) {
      const next = request.nextUrl.pathname + request.nextUrl.search;
      return nextjsMiddlewareRedirect(request, `/sign-in?next=${encodeURIComponent(next)}`);
    }
  },
  // Cookie lives 30 days; shorter "don't keep me signed in" sessions are enforced server-side (D10).
  { cookieConfig: { maxAge: 60 * 60 * 24 * 30 } },
);

export const config = {
  // Run on everything except static files and Next internals; includes /api/auth (Convex Auth's proxy route).
  matcher: ["/((?!.*\\..*|_next).*)", "/", "/(api|trpc)(.*)"],
};
