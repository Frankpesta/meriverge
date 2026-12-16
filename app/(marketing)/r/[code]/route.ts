import { NextResponse, type NextRequest } from "next/server";

// /r/<CODE> → 30-day `mv_ref` cookie → /sign-up (docs/01 §9). The code is validated again on sign-up.
export async function GET(request: NextRequest, ctx: RouteContext<"/r/[code]">) {
  const { code } = await ctx.params;
  const response = NextResponse.redirect(new URL("/sign-up", request.url));
  if (/^[A-Za-z0-9]{6,8}$/.test(code)) {
    response.cookies.set("mv_ref", code.toUpperCase(), {
      maxAge: 60 * 60 * 24 * 30,
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
    });
  }
  return response;
}
