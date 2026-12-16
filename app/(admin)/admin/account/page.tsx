import { Logo } from "@/components/brand/Logo";
import { SignOutButton } from "@/components/gates/SignOutButton";

// Placeholder — admin profile + mandatory 2FA setup (docs/06 §17) is built in Phase 3.
export default function AdminAccountPage() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col items-start justify-center gap-6 px-6">
      <Logo size={36} />
      <h1 className="text-3xl font-bold">Set up two-factor authentication</h1>
      <p className="text-mv-muted">Admins must turn on 2FA before using the admin area. The setup screen arrives in Phase 3.</p>
      <SignOutButton />
    </main>
  );
}
