import Link from "next/link";
import { Logo } from "@/components/brand/Logo";

// Left panel of docs/design/Auth.dc.html: converging lines drawing into one node.
// Collapses to a short header on mobile (docs/05 §20).
const LINES = [
  { d: "M0 40 C240 40 260 220 320 220", stroke: "rgba(255,255,255,.2)", delay: 0 },
  { d: "M0 130 C230 130 270 220 320 220", stroke: "rgba(255,255,255,.28)", delay: 0.15 },
  { d: "M0 220 H320", stroke: "#D7263D", delay: 0.3 },
  { d: "M0 310 C230 310 270 220 320 220", stroke: "rgba(255,255,255,.28)", delay: 0.45 },
  { d: "M0 400 C240 400 260 220 320 220", stroke: "rgba(255,255,255,.18)", delay: 0.6 },
];

function Lines({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 600 420" className={className} aria-hidden="true">
      <g fill="none" strokeWidth="1.4">
        {LINES.map((l) => (
          <path key={l.d} className="mv-draw" pathLength={1} d={l.d} stroke={l.stroke} style={{ animationDelay: `${l.delay}s` }} />
        ))}
        <path className="mv-draw" pathLength={1} d="M320 220 C400 220 430 70 600 40" stroke="#FF4D5E" strokeWidth="2.6" style={{ animationDelay: "0.9s" }} />
      </g>
      <circle className="mv-pulse" cx="320" cy="220" r="8" fill="#FF4D5E" opacity="0.6" />
      <circle cx="320" cy="220" r="8" fill="#FF4D5E" />
    </svg>
  );
}

export function AuthPanel() {
  return (
    <>
      {/* Mobile / tablet: compact header */}
      <header className="relative overflow-hidden border-b border-white/6 bg-[radial-gradient(circle_at_30%_30%,#2A0A10,#07080C_70%)] px-6 pb-6 pt-6 lg:hidden">
        <Link href="/" aria-label="Meriverge home" className="relative z-10 inline-flex">
          <Logo size={32} />
        </Link>
        <Lines className="pointer-events-none absolute -right-10 top-0 h-full w-auto opacity-60" />
        <p className="relative z-10 mt-6 font-display text-[28px] font-bold leading-[1.05] tracking-[-0.04em]">
          Every market.
          <br />
          One account.
        </p>
      </header>

      {/* Desktop: full panel */}
      <aside className="relative hidden min-h-dvh flex-[1_1_480px] flex-col justify-between overflow-hidden border-r border-white/6 bg-[radial-gradient(circle_at_30%_30%,#2A0A10,#07080C_70%)] p-12 lg:flex">
        <Link href="/" aria-label="Meriverge home" className="relative z-10 inline-flex w-fit">
          <Logo size={36} />
        </Link>
        <Lines className="absolute left-0 top-[22%] h-auto w-full opacity-90" />
        <div className="relative z-10">
          <h2 className="m-0 font-display text-[clamp(34px,3.4vw,52px)] font-bold leading-[1.02] tracking-[-0.04em]">
            Every market.
            <br />
            One account.
          </h2>
          <ul className="mt-7 flex flex-col gap-3 text-sm text-mv-text-2">
            <li>✓&nbsp; Verified accounts and 2FA by default</li>
            <li>✓&nbsp; A dedicated account manager</li>
            <li>✓&nbsp; Withdraw only to addresses you confirm</li>
          </ul>
        </div>
      </aside>
    </>
  );
}
