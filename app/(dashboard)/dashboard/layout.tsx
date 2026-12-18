import type { Metadata } from "next";
import { SmartsuppChat } from "@/components/chat/SmartsuppChat";
import { AppShell } from "@/components/dashboard/AppShell";
import { ClientGate } from "@/components/gates/ClientGate";
import { AuthProviders } from "@/components/providers/AuthProviders";

export const metadata: Metadata = { robots: { index: false, follow: false } };

// Phase 3 adds the sidebar, top bar and bottom tab bar (docs/05 §0). Gating: proxy.ts + ClientGate + Convex guards.
export default function DashboardLayout({ children }: LayoutProps<"/dashboard">) {
  return (
    <AuthProviders>
      <ClientGate area="dashboard">
        <AppShell mode="user">{children}</AppShell>
        <SmartsuppChat raiseOnMobile />
      </ClientGate>
    </AuthProviders>
  );
}
