import type { Metadata } from "next";
import { ClientGate } from "@/components/gates/ClientGate";
import { AuthProviders } from "@/components/providers/AuthProviders";

export const metadata: Metadata = { title: "Admin", robots: { index: false, follow: false } };

// Phase 3 adds the admin shell (docs/06 §0). Non-admins get a 404 from proxy.ts; Convex functions use requireAdmin.
export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <AuthProviders>
      <ClientGate area="admin">{children}</ClientGate>
    </AuthProviders>
  );
}
