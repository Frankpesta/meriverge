import type { Metadata } from "next";
import { AuthPanel } from "@/components/auth/AuthPanel";
import { AuthProviders } from "@/components/providers/AuthProviders";

export const metadata: Metadata = { robots: { index: false, follow: false } };

// Split layout from docs/design/Auth.dc.html; shared by every auth page (docs/05 §20).
export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <AuthProviders>
      <div className="flex min-h-dvh flex-col bg-mv-ink text-mv-text lg:flex-row">
        <AuthPanel />
        <main className="flex flex-[1_1_520px] items-start justify-center px-5 py-10 sm:px-6 lg:items-center lg:py-12">
          <div className="w-full max-w-[500px]">{children}</div>
        </main>
      </div>
    </AuthProviders>
  );
}
