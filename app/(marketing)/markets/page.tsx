import type { Metadata } from "next";
import { Crumbs } from "@/components/marketing/bits";
import { FeaturedChart, HeatTiles, MarketOverview } from "@/components/marketing/MarketsLive";
import { Reveal } from "@/components/motion/Reveal";
import { exchanges } from "@/content/home";

export const metadata: Metadata = {
  title: "Markets",
  description: "Live charts and quotes across crypto, forex, metals and energy.",
  alternates: { canonical: "/markets" },
};

// Markets.dc.html — live data only (TradingView + /api/market); the design's sample table and signals are not shipped.
export default function Markets() {
  return (
    <>
      <section className="px-5 pb-14 pt-16 sm:px-6 sm:pt-24">
        <div className="mx-auto flex max-w-[1240px] flex-wrap items-end justify-between gap-8">
          <div>
            <Crumbs current="Markets" />
            <h1 className="mv-hero-in mt-7 font-display text-[clamp(48px,7vw,100px)] font-bold leading-[0.96] tracking-[-0.045em]" style={{ animationDelay: "100ms" }}>
              Markets, <span className="text-mv-ember">live.</span>
            </h1>
          </div>
          <p className="mv-hero-in max-w-[440px] text-[17px] leading-[1.65] text-mv-text-3" style={{ animationDelay: "200ms" }}>
            Professional charting and quotes across every market we cover, streamed from our data partners.
          </p>
        </div>
      </section>
      <section className="px-5 pb-8 sm:px-6">
        <FeaturedChart />
      </section>
      <section className="px-5 pb-8 sm:px-6" aria-label="24-hour change">
        <HeatTiles />
      </section>
      <section className="px-5 pb-24 pt-12 sm:px-6 sm:pb-[120px]">
        <div className="mv-rv mx-auto max-w-[1240px]">
          <MarketOverview />
        </div>
      </section>
      <section className="rounded-t-[40px] bg-mv-ivory px-5 py-24 text-mv-ink-3 sm:px-6 sm:py-[110px]">
        <div className="mx-auto flex max-w-[1240px] flex-wrap items-center gap-12">
          <Reveal className="flex-[1_1_380px]">
            <p className="text-[13px] font-semibold uppercase tracking-[0.2em] text-mv-crimson-deep">Buy / sell digital currency</p>
            <h2 className="mt-[18px] font-display text-[clamp(34px,4.2vw,58px)] font-bold leading-[1.04] tracking-[-0.04em]">Get crypto from any major exchange.</h2>
            <p className="mt-5 text-[17px] leading-[1.7] text-mv-faint">
              Buy on the exchange you already trust, then send it to the deposit address shown in your Meriverge dashboard. Always copy the address from your dashboard — never from a chat or email.
            </p>
          </Reveal>
          <ul className="grid flex-[1_1_400px] grid-cols-2 gap-3 sm:grid-cols-3">
            {exchanges.map((v) => (
              <Reveal as="li" key={v} className="grid h-24 place-items-center rounded-[18px] border border-mv-ink-3/8 bg-white font-display text-lg font-semibold text-mv-slate">
                {v}
              </Reveal>
            ))}
          </ul>
        </div>
      </section>
      <div className="h-20 bg-mv-ivory" />
    </>
  );
}
