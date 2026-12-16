import { Logo } from "@/components/brand/Logo";

// Placeholder until Phase 1 builds the marketing home from docs/design/Main.dc.html.
export default function Home() {
  return (
    <main className="grid min-h-dvh place-items-center px-6">
      <div className="flex flex-col items-center gap-4 text-center">
        <Logo size={44} />
        <p className="font-display text-2xl font-semibold tracking-[-0.03em] text-mv-text">Capital, converged.</p>
      </div>
    </main>
  );
}
