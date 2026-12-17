import type { Metadata } from "next";
import { Crumbs } from "@/components/marketing/bits";
import { LegalReader } from "@/components/marketing/LegalReader";
import { Reveal } from "@/components/motion/Reveal";
import { certificates, legalDocs, legalUpdated, registerUrl } from "@/content/legal";
import { LEGAL_CONTENT } from "@/content/legal/index";
import { getPublicSettings } from "@/lib/publicData";

export const metadata: Metadata = {
  title: "Legal & compliance",
  description: "Our company register, terms, privacy, risk, AML/KYC, cookie and complaints policies.",
  alternates: { canonical: "/legal" },
};
export const revalidate = 300;

// Legal.dc.html. Register values come from settings (empty ones hidden); certificates only when provided.
export default async function Legal() {
  const { company: c } = await getPublicSettings();
  const facts = [
    ["Legal name", c.legalName],
    ["Registration no.", c.rcNumber],
    ["Jurisdiction", c.jurisdiction],
    ["Incorporated", c.incorporatedOn ? new Date(`${c.incorporatedOn}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }) : ""],
    ["Regulator", c.regulator],
    ["Licence no.", c.licenceNumber],
  ].filter(([, v]) => v);
  const docs = legalDocs.map((d) => {
    const Body = LEGAL_CONTENT[d.slug];
    return { ...d, body: <Body /> };
  });

  return (
    <>
      <section className="px-5 pb-[72px] pt-16 sm:px-6 sm:pt-24">
        <div className="mx-auto flex max-w-[1240px] flex-wrap items-end gap-12">
          <div className="flex-[1_1_520px]">
            <Crumbs current="Legal" />
            <h1 className="mv-hero-in mt-7 font-display text-[clamp(48px,6.6vw,96px)] font-bold leading-[0.96] tracking-[-0.045em]" style={{ animationDelay: "100ms" }}>
              Legal &amp; <span className="text-mv-ember">compliance.</span>
            </h1>
            <p className="mv-hero-in mt-7 max-w-[600px] text-lg leading-[1.65] text-mv-text-3" style={{ animationDelay: "200ms" }}>
              Everything you need to check who we are, how we are registered and the rules we operate by — published in full.
            </p>
          </div>
          {facts.length ? (
            <div className="mv-hero-in flex-[1_1_360px] rounded-[26px] border border-white/8 bg-mv-surface-1 p-8" style={{ animationDelay: "300ms" }}>
              <p className="flex items-center gap-3 font-display text-lg font-semibold">
                <svg viewBox="0 0 24 24" className="size-[22px]" fill="none" stroke="#3DDC97" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6zM9 12l2 2 4-4" />
                </svg>
                Company register
              </p>
              <dl className="mt-[22px] grid grid-cols-[auto_1fr] gap-x-6 gap-y-3.5 text-sm">
                {facts.map(([k, v]) => (
                  <div key={k} className="contents">
                    <dt className="text-mv-dim">{k}</dt>
                    <dd className="text-right font-mono">{v}</dd>
                  </div>
                ))}
              </dl>
              {registerUrl ? (
                <a href={registerUrl} target="_blank" rel="noreferrer" className="mv-ul mt-[22px] inline-block text-sm font-semibold text-mv-rose">
                  Verify on the official register →
                </a>
              ) : null}
            </div>
          ) : null}
        </div>
      </section>
      <section id="docs" className="px-5 pb-24 sm:px-6 sm:pb-[120px]">
        <LegalReader docs={docs} updated={legalUpdated} />
      </section>
      {certificates.length ? (
        <section className="rounded-t-[40px] bg-mv-ivory px-5 py-24 text-mv-ink-3 sm:px-6 sm:py-[110px]">
          <div className="mx-auto max-w-[1240px]">
            <Reveal className="flex flex-wrap items-end justify-between gap-5">
              <div>
                <p className="text-[13px] font-semibold uppercase tracking-[0.2em] text-mv-crimson-deep">Licences &amp; certificates</p>
                <h2 className="mt-[18px] font-display text-[clamp(34px,4.2vw,58px)] font-bold leading-[1.04] tracking-[-0.04em]">Our paperwork, in the open.</h2>
              </div>
              <p className="max-w-[420px] leading-[1.65] text-mv-faint">Each document links to the issuing authority so you can confirm it yourself.</p>
            </Reveal>
            <div className="mt-12 grid grid-cols-[repeat(auto-fit,minmax(min(260px,100%),1fr))] gap-[18px]">
              {certificates.map((cert) => (
                <Reveal key={cert.title} className="mv-lift rounded-3xl border border-mv-ink-3/8 bg-white p-[18px]">
                  {/* eslint-disable-next-line @next/next/no-img-element -- static scans of documents in /public/legal */}
                  <img src={cert.image} alt={cert.title} className="aspect-[4/3] w-full rounded-[14px] bg-mv-ivory-3 object-contain" />
                  <p className="px-1.5 pb-1.5 pt-4 font-display font-semibold">{cert.title}</p>
                  <p className="px-1.5 pb-1.5 text-[13px] text-mv-faint">{cert.href ? <a href={cert.href} className="mv-ul" target="_blank" rel="noreferrer">{cert.issuer}</a> : cert.issuer}</p>
                </Reveal>
              ))}
            </div>
          </div>
        </section>
      ) : null}
    </>
  );
}
