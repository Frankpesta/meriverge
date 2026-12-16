import type { Metadata } from "next";
import { AuthTabs } from "@/components/auth/AuthTabs";
import { SignInForm } from "@/components/auth/SignInForm";

export const metadata: Metadata = { title: "Sign in" };

export default async function SignInPage({ searchParams }: PageProps<"/sign-in">) {
  const params = await searchParams;
  const next = typeof params.next === "string" ? params.next : null;
  const siteHost = new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "https://merivergesolutions.com").host;
  return (
    <>
      <AuthTabs active="sign-in" search={next ? `?next=${encodeURIComponent(next)}` : undefined} />
      <SignInForm next={next} expired={params.expired === "1"} siteHost={siteHost} />
    </>
  );
}
