import type { Metadata } from "next";
import Link from "next/link";
import { Crumbs, Icon } from "@/components/marketing/bits";
import { MarketTabs } from "@/components/marketing/MarketTabs";
import { Reveal } from "@/components/motion/Reveal";
import { evSteps, services } from "@/content/services";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Products & services",
  description: "Forex, crypto, metals, energy, real estate and EV charging spots — plus asset management, stocks and retirement planning.",
  alternates: { canonical: "/services" },
};

const TONE = {
  dark: "bg-mv-ink-3 text-mv-text",
  light: "bg-white text-mv-ink-3",
  crimson: "bg-mv-crimson text-white",
} as const;

// Services.dc.html.
export default function Services() {
  return (
    <>
      <section className="px-5 pb-10 pt-16 sm:px-6 sm:pt-24">
        <div className="mx-auto max-w-[1240px]">
          <Crumbs current="Products & services" />
          <h1 className="mv-hero-in mt-7 font-display text-[clamp(48px,7vw,100px)] font-bold leading-[0.96] tracking-[-0.045em]" style={{ animationDelay: "100ms" }}>
            Everything you can
            <br />
            invest in, <span className="text-mv-ember">in one place.</span>
          </h1>
        </div>
      </section>
      <section className="px-5 pb-24 pt-12 sm:px-6 sm:pb-[120px]">
        <div className="mx-auto max-w-[1240px]">
          <MarketTabs />
        </div>
      </section>
      <section className="rounded-t-[40px] bg-mv-ivory px-5 py-24 text-mv-ink-3 sm:px-6 sm:py-[120px]">
        <div className="mx-auto max-w-[1240px]">
          <Reveal>
            <p className="text-[13px] font-semibold uppercase tracking-[0.2em] text-mv-crimson-deep">Our innovative</p>
            <h2 className="mt-[18px] font-display text-[clamp(40px,5.4vw,80px)] font-bold leading-none tracking-[-0.045em]">Services</h2>
          </Reveal>
          <div className="mt-14 grid grid-cols-1 gap-[18px] md:grid-cols-6">
            {services.map((s) => (
              <Reveal key={s.n} className={cn("mv-lift flex min-h-[320px] flex-col rounded-[28px] border border-mv-ink-3/8 p-9", s.span, TONE[s.tone])}>
                <div className="flex justify-between">
                  <span className="font-mono text-[13px] opacity-60">{s.n}</span>
                  <Icon d={s.icon} stroke={s.tone === "light" ? "#D7263D" : s.tone === "dark" ? "#FF4D5E" : "#FFFFFF"} width={1.5} className="size-11" />
                </div>
                <h3 className="mt-auto pt-12 font-display text-[28px] font-semibold tracking-[-0.02em]">{s.t}</h3>
                <p className="mt-3 max-w-[520px] text-[15px] leading-[1.65] opacity-80">{s.d}</p>
              </Reveal>
            ))}
          </div>
        </div>
      </section>
      <section className="bg-mv-ivory px-5 pb-24 sm:px-6 sm:pb-[120px]">
        <Reveal variant="scale" className="relative mx-auto max-w-[1240px] overflow-hidden rounded-[36px] bg-mv-ev-ink px-7 py-14 text-mv-text sm:px-16 sm:py-[72px]">
          <div className="mv-ring absolute right-20 top-[60px] hidden size-40 rounded-full border border-mv-signal/60 sm:block" style={{ animationDuration: "3s" }} aria-hidden="true" />
          <p className="text-[13px] font-semibold uppercase tracking-[0.2em] text-mv-signal">EV charging spots</p>
          <h2 className="mt-[18px] max-w-[760px] font-display text-[clamp(36px,4.6vw,64px)] font-bold leading-[1.02] tracking-[-0.04em]">How a charging spot earns for you</h2>
          <div className="relative mt-16">
            <svg viewBox="0 0 1100 4" preserveAspectRatio="none" className="absolute inset-x-0 top-[27px] hidden h-1 w-full md:block" aria-hidden="true">
              <path className="mv-drw" pathLength={1} d="M30 2H1070" stroke="#3DDC97" strokeWidth="2" />
            </svg>
            <ol className="relative grid grid-cols-1 gap-7 md:grid-cols-3">
              {evSteps.map((e) => (
                <Reveal as="li" key={e.n}>
                  <span className="grid size-14 place-items-center rounded-full border-2 border-mv-signal bg-mv-ev-ink font-display font-bold text-mv-signal">{e.n}</span>
                  <h3 className="mt-[22px] font-display text-[21px] font-semibold">{e.t}</h3>
                  <p className="mt-2.5 text-[15px] leading-[1.65] text-mv-ev-text">{e.d}</p>
                </Reveal>
              ))}
            </ol>
          </div>
          <div className="mt-14 flex flex-wrap items-center gap-4">
            <Link href="/sign-up" className="mv-btn rounded-[14px] bg-mv-signal px-7 py-[17px] font-bold text-mv-signal-ink">
              See EV plans in your dashboard
            </Link>
            <span className="text-sm text-mv-ev-dim">Plan pricing and terms are shown after sign-in.</span>
          </div>
        </Reveal>
      </section>
    </>
  );
}
