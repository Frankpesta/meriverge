import type { Metadata } from "next";
import { cookies } from "next/headers";
import { AuthTabs } from "@/components/auth/AuthTabs";
import { SignUpForm } from "@/components/auth/SignUpForm";
import { countryOptions } from "@/lib/countries";

export const metadata: Metadata = { title: "Create your account" };

export default async function SignUpPage({ searchParams }: PageProps<"/sign-up">) {
  const params = await searchParams;
  const fromQuery = typeof params.ref === "string" ? params.ref : undefined;
  const fromCookie = (await cookies()).get("mv_ref")?.value;
  const referral = [fromQuery, fromCookie].find((c) => c && /^[A-Za-z0-9]{6,8}$/.test(c))?.toUpperCase();
  return (
    <>
      <AuthTabs active="sign-up" />
      {/* Names are computed on the server so the client renders the exact same list (no hydration mismatch). */}
      <SignUpForm referralCode={referral} countries={countryOptions()} />
    </>
  );
}
