import { Logo } from "@/components/brand/Logo";
import { SignOutButton } from "@/components/gates/SignOutButton";

// Placeholder — the real home (docs/05 §2, Dash.dc.html) is built in Phase 7.
export default function DashboardHome() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col items-start justify-center gap-6 px-6">
      <Logo size={36} />
      <h1 className="text-3xl font-bold">Dashboard</h1>
      <p className="text-mv-muted">Your account is verified. The full dashboard is being built.</p>
      <SignOutButton />
    </main>
  );
}
