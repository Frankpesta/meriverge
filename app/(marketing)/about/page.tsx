import type { Metadata } from "next";
import { Crumbs, Eyebrow, H2, Icon } from "@/components/marketing/bits";
import { Marquee } from "@/components/motion/Marquee";
import { Reveal } from "@/components/motion/Reveal";
import { hero, timeline, who, why, words } from "@/content/about";

export const metadata: Metadata = { title: "About", description: hero.sub, alternates: { canonical: "/about" } };

// About.dc.html. The Community Fund section is not built in v1 (docs/07 §2).
export default function About() {
  const milestones = timeline.filter((m) => m.date);
  return (
    <>
      <section className="relative px-5 pb-[72px] pt-16 sm:px-6 sm:pt-24">
        <div className="pointer-events-none absolute -left-40 -top-[120px] size-[560px] rounded-full bg-[radial-gradient(circle,rgba(215,38,61,.22),transparent_65%)]" />
        <div className="relative mx-auto max-w-[1240px]">
          <Crumbs current="About" />
          <h1 className="mv-hero-in mt-7 max-w-[1100px] font-display text-[clamp(48px,7vw,104px)] font-bold leading-[0.96] tracking-[-0.045em]" style={{ animationDelay: "100ms" }}>
            {hero.title}
            <span className="text-mv-ember">{hero.accent}</span>
          </h1>
          <p className="mv-hero-in mt-8 max-w-[640px] text-[19px] leading-[1.65] text-mv-text-3" style={{ animationDelay: "220ms" }}>
            {hero.sub}
          </p>
        </div>
      </section>
      <div className="border-y border-white/7 py-[26px]">
        <Marquee>
          {words.map((w, i) => (
            <span key={w} className="whitespace-nowrap px-8 font-display text-[44px] font-semibold tracking-[-0.03em]" style={{ color: i % 2 ? "var(--mv-surface-3)" : "var(--mv-text)" }}>
              {w} ✦
            </span>
          ))}
        </Marquee>
      </div>
      <section className="px-5 py-24 sm:px-6 sm:py-[120px]">
        <div className="mx-auto grid max-w-[1240px] grid-cols-1 gap-16 md:grid-cols-2">
          <Reveal variant="left">
            <Eyebrow>Who we are</Eyebrow>
            <H2 className="text-[clamp(34px,4vw,54px)]">{who.title}</H2>
          </Reveal>
          <Reveal className="text-[17px] leading-[1.8] text-mv-text-3">
            {who.body.map((p, i) => (
              <p key={i} className={i ? "mt-5" : ""}>
                {p}
              </p>
            ))}
          </Reveal>
        </div>
      </section>
      {milestones.length ? (
        <section className="px-5 pb-24 sm:px-6 sm:pb-[120px]">
          <div className="mx-auto max-w-[1240px]">
            <Reveal>
              <Eyebrow>Our journey</Eyebrow>
              <H2 className="text-[clamp(34px,4vw,54px)]">From registration to launch</H2>
            </Reveal>
            <div className="relative mt-16 pl-12">
              <svg viewBox="0 0 4 600" preserveAspectRatio="none" className="absolute left-[11px] top-2 h-[calc(100%-16px)] w-1" aria-hidden="true">
                <path className="mv-drw" pathLength={1} d="M2 0V600" stroke="#D7263D" strokeWidth="2" />
              </svg>
              <ol className="flex flex-col gap-11">
                {milestones.map((m) => (
                  <Reveal as="li" key={m.title} className="relative">
                    <span className="absolute -left-[46px] top-1.5 size-[22px] rounded-full border-2 border-mv-ember bg-mv-ink shadow-[0_0_18px_rgba(255,77,94,.6)]" aria-hidden="true" />
                    <p className="font-mono text-sm text-mv-rose">{m.date}</p>
                    <h3 className="mt-2 font-display text-[26px] font-semibold tracking-[-0.02em]">{m.title}</h3>
                    <p className="mt-2.5 max-w-[620px] leading-[1.65] text-mv-muted">{m.text}</p>
                  </Reveal>
                ))}
              </ol>
            </div>
          </div>
        </section>
      ) : null}
      <section className="rounded-t-[40px] bg-mv-ivory px-5 py-24 text-mv-ink-3 sm:px-6 sm:py-[120px]">
        <div className="mx-auto max-w-[1240px]">
          <Reveal className="flex flex-wrap items-end justify-between gap-6">
            <div>
              <Eyebrow tone="light">One-of-a-kind</Eyebrow>
              <h2 className="mt-[18px] font-display text-[clamp(40px,5.4vw,80px)] font-bold leading-none tracking-[-0.045em]">Why Meriverge</h2>
            </div>
            <p className="max-w-[420px] text-[17px] leading-relaxed text-mv-faint">Eight commitments we hold ourselves to — and that you can hold us to.</p>
          </Reveal>
          <div className="mt-14 grid grid-cols-[repeat(auto-fit,minmax(min(260px,100%),1fr))] gap-4">
            {why.map((w) => (
              <Reveal key={w.t} className="mv-lift rounded-3xl border border-mv-ink-3/8 bg-white p-[30px]">
                <span className="grid size-[52px] place-items-center rounded-full bg-mv-rose-wash">
                  <Icon d={w.icon} stroke="#B0182C" className="size-6" />
                </span>
                <h3 className="mt-[22px] font-display text-lg font-semibold tracking-[-0.01em]">{w.t}</h3>
                <p className="mt-2.5 text-sm leading-relaxed text-mv-faint">{w.d}</p>
              </Reveal>
            ))}
          </div>
        </div>
      </section>
      <div className="h-20 bg-mv-ivory" />
    </>
  );
}
