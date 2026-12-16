import { Logo } from "@/components/brand/Logo";
import { SignOutButton } from "@/components/gates/SignOutButton";

// Placeholder — the overview (docs/06 §1, AdminOverview.dc.html) is built in Phase 8.
export default function AdminOverview() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col items-start justify-center gap-6 px-6">
      <Logo size={36} />
      <h1 className="text-3xl font-bold">Admin</h1>
      <p className="text-mv-muted">The admin overview is being built.</p>
      <SignOutButton />
    </main>
  );
}
