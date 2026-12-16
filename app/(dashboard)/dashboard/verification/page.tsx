import { Logo } from "@/components/brand/Logo";
import { SignOutButton } from "@/components/gates/SignOutButton";

// Placeholder — the KYC gate (docs/05 §1, Kyc.dc.html) is built in Phase 3.
export default function VerificationPage() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col items-start justify-center gap-6 px-6">
      <Logo size={36} />
      <p className="eyebrow">Step 3 of 4</p>
      <h1 className="text-3xl font-bold">Verify your identity</h1>
      <p className="text-mv-muted">Identity document upload opens here in the next build phase.</p>
      <SignOutButton />
    </main>
  );
}
