import type { Metadata } from "next";
import Link from "next/link";
import { Eyebrow, H2, Icon } from "@/components/marketing/bits";
import { BtcCardPrice, LiveTicker } from "@/components/marketing/LiveTicker";
import { Marquee } from "@/components/motion/Marquee";
import { MagneticButton } from "@/components/motion/MagneticButton";
import { Reveal } from "@/components/motion/Reveal";
import { about, assets, ev, exchanges, hero, securityNotice, services, steps, trust } from "@/content/home";
import { testimonials } from "@/content/testimonials";
import { getActivityFeed, getPublicSettings } from "@/lib/publicData";

export const metadata: Metadata = {
  title: { absolute: "Meriverge — Capital, converged." },
  description: hero.sub,
  alternates: { canonical: "/" },
};
export const revalidate = 300;

const ago = (at: number) => {
  const m = Math.max(1, Math.round((Date.now() - at) / 60_000));
  return m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} d ago`;
};

export default async function Home() {
  const [settings, feed] = await Promise.all([getPublicSettings(), getActivityFeed()]);
  const c = settings.contact;
  const contactRows = [
    c.phone ? { icon: "☎", text: c.phone, href: `tel:${c.phone.replace(/\s/g, "")}` } : null,
    c.email ? { icon: "@", text: c.email, href: `mailto:${c.email}` } : null,
    c.address ? { icon: "⌂", text: c.address, href: null } : null,
  ].filter((r) => r !== null);

  return (
    <>
      {/* Hero */}
      <section className="relative px-5 pb-16 pt-14 sm:px-6 sm:pt-20">
        <div className="mv-gridbg pointer-events-none absolute inset-0" />
        <div className="pointer-events-none absolute -right-[120px] -top-20 size-[640px] rounded-full bg-[radial-gradient(circle,rgba(215,38,61,.28),transparent_65%)]" />
        <div className="relative mx-auto flex max-w-[1240px] flex-wrap items-center gap-12">
          <div className="min-w-0 flex-[1_1_540px]">
            <p className="mv-hero-in inline-flex items-center gap-2.5 rounded-full border border-white/12 bg-white/3 px-3.5 py-2 text-[13px] text-mv-text-2">
              <span className="size-2 rounded-full bg-mv-signal shadow-[0_0_12px_var(--mv-signal)]" aria-hidden="true" />
              {hero.eyebrow}
            </p>
            <h1 className="mt-7 font-display text-[clamp(56px,7.4vw,112px)] font-bold leading-[0.94] tracking-[-0.045em]">
              <span className="mv-hero-in inline-block" style={{ animationDelay: "120ms" }}>
                Capital,
              </span>
              <br />
              <span className="mv-hero-in inline-block text-mv-ember" style={{ animationDelay: "240ms" }}>
                converged.
              </span>
            </h1>
            <p className="mv-hero-in mt-7 max-w-[540px] text-[19px] leading-relaxed text-mv-text-3" style={{ animationDelay: "360ms" }}>
              {hero.sub}
            </p>
            <div className="mv-hero-in mt-10 flex flex-wrap gap-3.5" style={{ animationDelay: "480ms" }}>
              <MagneticButton href="/sign-up" className="inline-flex items-center gap-2.5 rounded-[14px] bg-mv-crimson px-7 py-[17px] text-[15px] font-semibold text-white">
                Open an account
                <Icon d="M5 12h14M13 6l6 6-6 6" className="size-4" width={2.2} />
              </MagneticButton>
              <Link href="/markets" className="mv-btn inline-flex items-center rounded-[14px] border border-white/18 px-7 py-[17px] text-[15px] font-semibold">
                Explore markets
              </Link>
            </div>
            <ul className="mv-hero-in mt-11 flex flex-wrap gap-x-7 gap-y-3 text-[13px] text-mv-text-4" style={{ animationDelay: "600ms" }}>
              {hero.trust.map((t) => (
                <li key={t}>✓&nbsp; {t}</li>
              ))}
            </ul>
          </div>
          <div className="relative h-[420px] min-w-0 flex-[1_1_460px] sm:h-[540px]" aria-hidden="true">
            <svg viewBox="0 0 520 540" className="absolute inset-0 size-full">
              <g fill="none" strokeWidth="1.4" strokeLinecap="round">
                <path className="mv-drt" pathLength={1} d="M0 60 C180 60 200 300 260 300" stroke="rgba(255,255,255,.22)" />
                <path className="mv-drt" style={{ animationDelay: ".1s" }} pathLength={1} d="M0 150 C170 150 210 300 260 300" stroke="rgba(255,255,255,.3)" />
                <path className="mv-drt" style={{ animationDelay: ".2s" }} pathLength={1} d="M0 240 C160 240 220 300 260 300" stroke="#D7263D" />
                <path className="mv-drt" style={{ animationDelay: ".3s" }} pathLength={1} d="M0 360 C160 360 220 300 260 300" stroke="rgba(255,255,255,.3)" />
                <path className="mv-drt" style={{ animationDelay: ".4s" }} pathLength={1} d="M0 470 C180 470 200 300 260 300" stroke="rgba(255,255,255,.18)" />
                <path className="mv-drt" style={{ animationDelay: ".6s" }} pathLength={1} d="M260 300 C320 300 340 120 520 90" stroke="#FF4D5E" strokeWidth="2.4" />
              </g>
              <circle cx="260" cy="300" r="10" fill="#FF4D5E" />
            </svg>
            <div className="mv-ring absolute left-[calc(50%-30px)] top-[calc(55.5%-30px)] size-[60px] rounded-full border-2 border-mv-ember" />
            <div className="mv-float absolute left-[4%] top-[4%] w-[230px] rounded-[20px] border border-white/10 bg-[rgba(18,22,33,.78)] p-5 backdrop-blur-[14px] sm:w-[250px]">
              <div className="flex justify-between text-xs text-mv-text-4">
                <span>Portfolio mix</span>
                <span>Illustrative</span>
              </div>
              <div className="my-4 flex h-2.5 gap-[3px] overflow-hidden rounded-md">
                <span className="flex-[40] bg-mv-ember" />
                <span className="flex-[25] bg-mv-gold" />
                <span className="flex-[20] bg-mv-blue" />
                <span className="flex-[15] bg-mv-signal" />
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs text-mv-text-2">
                <span>● Crypto 40%</span>
                <span>● Metals 25%</span>
                <span>● Forex 20%</span>
                <span>● Property 15%</span>
              </div>
            </div>
            <div className="mv-float absolute bottom-[6%] right-[2%] w-[250px] rounded-[20px] border border-white/10 bg-[rgba(18,22,33,.78)] p-5 backdrop-blur-[14px] sm:w-[270px]" style={{ animationDuration: "7s", animationDelay: "-3s" }}>
              <div className="flex items-center justify-between">
                <span className="font-display font-semibold">BTC / USD</span>
                <span className="flex items-center gap-1.5 text-[11px] text-mv-signal">
                  <span className="size-1.5 rounded-full bg-mv-signal" />
                  LIVE
                </span>
              </div>
              <svg viewBox="0 0 230 70" className="mt-3 h-[70px] w-full">
                <path d="M0 58 L20 52 L40 55 L60 40 L80 44 L100 30 L120 34 L140 22 L160 26 L180 14 L200 18 L230 6" fill="none" stroke="#3DDC97" strokeWidth="2" className="mv-drt" pathLength={1} style={{ animationDelay: ".8s" }} />
              </svg>
              <div className="mt-1.5">
                <BtcCardPrice />
              </div>
            </div>
          </div>
        </div>
      </section>

      <LiveTicker />

      {/* Security notice */}
      <section className="px-5 pt-14 sm:px-6">
        <Reveal className="mx-auto flex max-w-[1240px] flex-wrap items-center gap-5 rounded-[20px] border border-mv-gold/30 bg-mv-gold/6 px-7 py-6">
          <Icon d="M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6zM9 12l2 2 4-4" stroke="#E8B86B" className="size-10 shrink-0" />
          <div className="flex-[1_1_280px]">
            <p className="font-display font-semibold text-mv-pill-pending">{securityNotice.title}</p>
            <p className="mt-1 text-[15px] leading-relaxed text-mv-gold-text">{securityNotice.body}</p>
          </div>
        </Reveal>
      </section>

      {/* About + contact */}
      <section className="px-5 py-24 sm:px-6 sm:py-[120px]">
        <div className="mx-auto flex max-w-[1240px] flex-wrap items-center gap-14">
          <Reveal variant="left" className="flex-[1_1_480px]">
            <Eyebrow>About Meriverge</Eyebrow>
            <H2>{about.title}</H2>
            <p className="mt-6 max-w-[600px] text-lg leading-[1.7] text-mv-text-3">{about.body}</p>
            <Link href="/about" className="mv-ul mt-7 inline-block font-semibold text-mv-ember">
              Read our story →
            </Link>
          </Reveal>
          <Reveal variant="scale" className="flex-[1_1_340px] rounded-3xl border border-white/8 bg-mv-surface-1 p-8">
            <h3 className="font-display text-[22px] font-semibold">Talk to us</h3>
            {contactRows.length ? (
              <ul className="mt-6 flex flex-col gap-[18px] text-[15px] text-mv-text-2">
                {contactRows.map((r) => (
                  <li key={r.text} className="flex items-center gap-3.5">
                    <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-mv-crimson/14 text-mv-ember" aria-hidden="true">
                      {r.icon}
                    </span>
                    {r.href ? (
                      <a href={r.href} className="mv-ul break-all">
                        {r.text}
                      </a>
                    ) : (
                      <span>{r.text}</span>
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-6 text-[15px] text-mv-text-2">Send us a message and the right person on our team will reply.</p>
            )}
            <Link href="/help#contact" className="mv-btn mt-7 block rounded-xl border border-mv-crimson/60 py-[15px] text-center font-semibold text-mv-rose">
              Send a message
            </Link>
          </Reveal>
        </div>
      </section>

      {/* Five markets */}
      <section className="px-5 pb-24 sm:px-6 sm:pb-[120px]">
        <div className="mx-auto max-w-[1240px]">
          <Reveal className="flex flex-wrap items-end justify-between gap-6">
            <div>
              <Eyebrow>Tradable markets</Eyebrow>
              <H2>Five markets. One account.</H2>
            </div>
            <p className="max-w-[400px] text-[17px] leading-relaxed text-mv-text-3">Spread risk across asset classes that move differently — all from a single dashboard.</p>
          </Reveal>
          <div className="mt-14 grid grid-cols-[repeat(auto-fit,minmax(210px,1fr))] gap-4">
            {assets.map((a) => (
              <Reveal key={a.name} className="mv-lift flex min-h-[250px] flex-col rounded-[22px] border border-white/8 bg-[linear-gradient(180deg,var(--mv-surface-hi),var(--mv-surface-lo))] px-6 pb-8 pt-7">
                <div className="flex items-center justify-between">
                  <span className="grid size-[52px] place-items-center rounded-2xl border border-mv-crimson/35 bg-mv-crimson/12">
                    <Icon d={a.icon} stroke="#FF4D5E" className="size-6" />
                  </span>
                  <span className="font-mono text-xs text-mv-dim">{a.tag}</span>
                </div>
                <h3 className="mt-auto pt-10 font-display text-2xl font-semibold">{a.name}</h3>
                <p className="mt-2 text-sm leading-relaxed text-mv-muted">{a.desc}</p>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* Services (light) */}
      <section className="rounded-t-[40px] bg-mv-ivory px-5 py-24 text-mv-ink-3 sm:px-6 sm:py-[120px]">
        <div className="mx-auto max-w-[1240px]">
          <Reveal className="mx-auto max-w-[720px] text-center">
            <Eyebrow tone="light">Managed for you</Eyebrow>
            <H2>Services built around your goals</H2>
          </Reveal>
          <div className="mt-16 grid grid-cols-[repeat(auto-fit,minmax(min(300px,100%),1fr))] gap-5">
            {services.map((s) => (
              <Reveal key={s.n} className="mv-lift flex min-h-[400px] flex-col rounded-[28px] border border-mv-ink-3/8 bg-white p-9">
                <div className="flex items-start justify-between">
                  <span className="font-display text-[64px] font-bold leading-none text-mv-ivory-2" aria-hidden="true">
                    {s.n}
                  </span>
                  <Icon d={s.icon} stroke="#D7263D" width={1.4} className="size-14" />
                </div>
                <h3 className="mt-auto font-display text-[28px] font-semibold tracking-[-0.02em]">{s.t}</h3>
                <p className="mt-3.5 text-[15px] leading-[1.65] text-mv-faint">{s.d}</p>
                <Link href="/services" className="mv-ul mt-6 self-start font-semibold text-mv-crimson-deep">
                  Learn more →
                </Link>
              </Reveal>
            ))}
          </div>
          <Reveal className="mt-14 flex flex-wrap items-center justify-center gap-5">
            <span className="text-mv-faint">Retirement, insights and more —</span>
            <Link href="/services" className="mv-btn rounded-xl bg-mv-ink-3 px-[26px] py-[15px] font-semibold text-white">
              All products &amp; services
            </Link>
          </Reveal>
        </div>
      </section>

      {/* EV band */}
      <section className="bg-mv-ivory px-5 pb-6 sm:px-6">
        <Reveal variant="scale" className="relative mx-auto flex max-w-[1340px] flex-wrap items-center overflow-hidden rounded-[36px] bg-mv-ink-3 text-mv-text">
          <div className="relative z-[1] flex-[1_1_480px] px-7 py-14 sm:px-16 sm:py-[72px]">
            <p className="text-[13px] font-semibold uppercase tracking-[0.2em] text-mv-signal">EV charging stations</p>
            <h2 className="mt-[18px] font-display text-[clamp(40px,5vw,72px)] font-bold leading-none tracking-[-0.04em]">{ev.title}</h2>
            <p className="mt-6 max-w-[520px] text-[17px] leading-[1.7] text-mv-text-3">{ev.body}</p>
            <Link href="/sign-up" className="mv-btn mt-9 inline-block rounded-[14px] bg-mv-signal px-7 py-[17px] font-bold text-mv-signal-ink">
              Buy a spot
            </Link>
          </div>
          <div className="relative h-[360px] flex-[1_1_380px] sm:h-[460px]" aria-hidden="true">
            <svg viewBox="0 0 420 460" className="size-full">
              <rect x="150" y="70" width="120" height="250" rx="22" fill="#151A24" stroke="rgba(255,255,255,.12)" />
              <rect x="172" y="96" width="76" height="60" rx="10" fill="#0B0D13" stroke="#3DDC97" strokeOpacity=".5" />
              <path d="M214 106l-14 22h12l-6 20 18-26h-12l6-16z" fill="#3DDC97" />
              <rect x="172" y="176" width="76" height="8" rx="4" fill="rgba(255,255,255,.08)" />
              <rect x="172" y="176" width="52" height="8" rx="4" fill="#3DDC97" />
              <path className="mv-drw" pathLength={1} d="M210 320 C210 400 320 380 340 430" fill="none" stroke="#3DDC97" strokeWidth="5" strokeLinecap="round" />
              <rect x="190" y="320" width="40" height="18" rx="5" fill="#151A24" />
            </svg>
            <div className="mv-ring absolute left-[calc(50%-70px)] top-[70px] size-[140px] rounded-full border border-mv-signal/60 sm:top-[90px]" style={{ animationDuration: "3s" }} />
          </div>
        </Reveal>
      </section>
      <div className="h-6 bg-mv-ivory" />

      {/* Steps */}
      <section className="px-5 py-24 sm:px-6 sm:py-[120px]">
        <div className="mx-auto max-w-[1240px]">
          <Reveal className="text-center">
            <Eyebrow>Simple but effective</Eyebrow>
            <H2>Three steps to get started</H2>
          </Reveal>
          <div className="relative mt-20">
            <svg viewBox="0 0 1200 4" preserveAspectRatio="none" className="absolute inset-x-0 top-[35px] hidden h-1 w-full md:block" aria-hidden="true">
              <path className="mv-drw" pathLength={1} d="M60 2H1140" stroke="#D7263D" strokeWidth="2" />
            </svg>
            <ol className="relative grid grid-cols-1 gap-12 md:grid-cols-3 md:gap-8">
              {steps.map((s) => (
                <Reveal as="li" key={s.n} className="px-3 text-center">
                  <span className="mx-auto grid size-[72px] place-items-center rounded-full border-2 border-mv-crimson bg-mv-ink font-display text-2xl font-bold text-mv-ember shadow-[0_0_0_10px_var(--mv-ink),0_0_40px_rgba(215,38,61,.5)]">{s.n}</span>
                  <h3 className="mt-7 font-display text-[22px] font-semibold">{s.t}</h3>
                  <p className="mx-auto mt-3 max-w-[320px] text-[15px] leading-[1.65] text-mv-muted">{s.d}</p>
                </Reveal>
              ))}
            </ol>
          </div>
        </div>
      </section>

      {/* Trust */}
      <section className="px-5 pb-24 sm:px-6 sm:pb-[120px]">
        <div className="mx-auto flex max-w-[1240px] flex-wrap gap-14">
          <Reveal variant="left" className="flex-[1_1_300px]">
            <Eyebrow>Built for trust</Eyebrow>
            <H2 className="text-[clamp(36px,4.2vw,56px)]">Protection at every layer.</H2>
            <p className="mt-6 text-[17px] leading-[1.7] text-mv-text-3">Your account, your funds and your data are guarded by controls at every step.</p>
            <Link href="/legal" className="mv-ul mt-6 inline-block font-semibold text-mv-ember">
              Licences &amp; compliance →
            </Link>
          </Reveal>
          <div className="grid flex-[2_1_520px] grid-cols-[repeat(auto-fit,minmax(min(240px,100%),1fr))] gap-3.5">
            {trust.map((t) => (
              <Reveal key={t.t} className="mv-lift rounded-[20px] border border-white/8 bg-mv-surface-1 p-[26px]">
                <Icon d={t.icon} stroke="#FF4D5E" className="size-[26px]" />
                <h3 className="mt-[18px] font-display text-[17px] font-semibold">{t.t}</h3>
                <p className="mt-2 text-sm leading-relaxed text-mv-muted">{t.d}</p>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* Recent transactions — only when enabled in settings, real anonymised rows (docs/07 §2) */}
      {settings.showActivityFeed && feed.length ? (
        <section className="px-5 pb-24 sm:px-6 sm:pb-[120px]">
          <div className="mx-auto max-w-[1240px]">
            <Reveal>
              <Eyebrow>Live activity</Eyebrow>
              <H2 className="text-[clamp(36px,4.2vw,56px)]">Recent transactions</H2>
            </Reveal>
            <Reveal variant="scale" className="mt-10 overflow-x-auto rounded-3xl border border-white/8 bg-mv-surface-0">
              <table className="w-full min-w-[680px] border-collapse text-sm">
                <thead>
                  <tr className="text-left text-xs uppercase tracking-[0.12em] text-mv-dim">
                    <th className="px-7 py-5 font-medium">Asset</th>
                    <th className="p-5 font-medium">Type</th>
                    <th className="p-5 font-medium">Account</th>
                    <th className="p-5 font-medium">Tx ID</th>
                    <th className="p-5 text-right font-medium">Amount</th>
                    <th className="px-7 py-5 text-right font-medium">Time</th>
                  </tr>
                </thead>
                <tbody>
                  {feed.map((r) => (
                    <tr key={r.id} className="border-t border-white/6">
                      <td className="px-7 py-5 font-semibold">{r.coin}</td>
                      <td className="p-5">
                        <span className={r.kind === "deposit" ? "rounded-full bg-mv-signal/14 px-2.5 py-1 text-xs text-mv-pill-success" : "rounded-full bg-mv-gold/14 px-2.5 py-1 text-xs text-mv-pill-pending"}>{r.kind === "deposit" ? "Deposit" : "Withdrawal"}</span>
                      </td>
                      <td className="p-5 font-mono text-mv-text-3">{r.account}</td>
                      <td className="p-5 font-mono text-mv-dim">{r.txId}</td>
                      <td className="p-5 text-right font-mono font-medium">${(r.amountCents / 100).toLocaleString("en-US")}</td>
                      <td className="px-7 py-5 text-right text-mv-dim">{ago(r.at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Reveal>
          </div>
        </section>
      ) : null}

      {/* Testimonials — only real, permissioned reviews */}
      {testimonials.length ? (
        <section className="px-5 pb-24 sm:px-6 sm:pb-[120px]">
          <div className="mx-auto max-w-[1240px]">
            <Reveal className="text-center">
              <Eyebrow>Investor stories</Eyebrow>
              <H2 className="text-[clamp(36px,4.2vw,56px)]">In our clients’ words</H2>
            </Reveal>
            <div className="mt-14 grid grid-cols-[repeat(auto-fit,minmax(min(300px,100%),1fr))] gap-[18px]">
              {testimonials.map((q) => (
                <Reveal as="figure" key={q.name} className="mv-lift m-0 rounded-3xl border border-white/8 bg-mv-surface-1 p-8">
                  <blockquote className="text-base italic leading-[1.7] text-mv-text-2">{q.quote}</blockquote>
                  <figcaption className="mt-6">
                    <span className="block font-semibold">{q.name}</span>
                    <span className="text-[13px] text-mv-dim">{q.detail}</span>
                  </figcaption>
                </Reveal>
              ))}
            </div>
          </div>
        </section>
      ) : null}

      {/* Exchanges */}
      <section className="pb-24 sm:pb-[120px]">
        <Reveal className="px-5 text-center sm:px-6">
          <Eyebrow>Funding your account</Eyebrow>
          <h2 className="mt-[18px] font-display text-[clamp(32px,3.6vw,48px)] font-bold tracking-[-0.03em]">Buy crypto on any major exchange, then deposit</h2>
        </Reveal>
        <Marquee fade duration={36} className="mt-12" label="Exchanges">
          {exchanges.map((v) => (
            <span key={v} className="whitespace-nowrap px-12 font-display text-[30px] font-semibold text-mv-slate-2">
              {v}
            </span>
          ))}
        </Marquee>
      </section>

      {/* Support / FAQ (community fund not built in v1 — docs/07 §2) */}
      <section className="px-5 pb-24 sm:px-6 sm:pb-[120px]">
        <div className="mx-auto grid max-w-[1240px] grid-cols-1 gap-[18px] md:grid-cols-2">
          {[
            { t: "Talk to support", d: "Real people on tickets, email and messaging.", cta: "Contact support →", icon: "M4 14v-2a8 8 0 0116 0v2M4 14h3v5H5a1 1 0 01-1-1zm16 0h-3v5h2a1 1 0 001-1z", href: "/help#contact" },
            { t: "FAQs", d: "Answers on accounts, deposits, plans and withdrawals.", cta: "Find answers →", icon: "M9.5 9.5a2.5 2.5 0 015 0c0 1.7-2.5 2-2.5 3.5M12 17h.01M12 21a9 9 0 110-18 9 9 0 010 18z", href: "/help" },
          ].map((x) => (
            <Reveal key={x.t} as={Link} href={x.href} className="mv-lift flex gap-5 rounded-3xl border border-white/8 bg-mv-surface-1 p-8">
              <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-mv-crimson/12">
                <Icon d={x.icon} stroke="#FF4D5E" className="size-[26px]" />
              </span>
              <span>
                <span className="block font-display text-xl font-semibold">{x.t}</span>
                <span className="mt-1.5 block leading-relaxed text-mv-muted">{x.d}</span>
                <span className="mt-3 block font-semibold text-mv-ember">{x.cta}</span>
              </span>
            </Reveal>
          ))}
        </div>
      </section>
    </>
  );
}
