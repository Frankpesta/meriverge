import type { Metadata } from "next";
import { Icon } from "@/components/marketing/bits";
import { ContactForm } from "@/components/marketing/ContactForm";
import { HelpSearchAndFaq } from "@/components/marketing/HelpCentre";
import { Reveal } from "@/components/motion/Reveal";
import { getPublicSettings } from "@/lib/publicData";

export const metadata: Metadata = {
  title: "Help centre",
  description: "Answers on accounts, deposits, plans and withdrawals — and how to reach a real person.",
  alternates: { canonical: "/help" },
};
export const revalidate = 300;

// Help.dc.html. Contact channels come from settings; empty ones are hidden; no "online now" claims (D59).
export default async function Help() {
  const { contact: c } = await getPublicSettings();
  const channels = [
    c.email ? { t: "Email", d: c.email, href: `mailto:${c.email}`, icon: "M4 6h16v12H4zM4 7l8 6 8-6" } : null,
    c.whatsapp ? { t: "WhatsApp", d: c.whatsapp, href: `https://wa.me/${c.whatsapp.replace(/\D/g, "")}`, icon: "M5 19l1.2-3.6A7.5 7.5 0 1112 19.5a7.4 7.4 0 01-3.4-.8z" } : null,
    c.telegram ? { t: "Telegram", d: c.telegram, href: `https://t.me/${c.telegram.replace(/^@/, "")}`, icon: "M21 4L3 11l6 2 2 6 3-4 5 4z" } : null,
    c.phone ? { t: "Phone", d: c.phone, href: `tel:${c.phone.replace(/\s/g, "")}`, icon: "M5 4h4l2 5-2.5 1.5a11 11 0 005 5L15 13l5 2v4a2 2 0 01-2 2A16 16 0 013 6a2 2 0 012-2z" } : null,
    { t: "Contact form", d: "Write to us below — a person replies.", href: "#contact", icon: "M21 12a8 8 0 01-11.6 7.1L4 20l1-4.6A8 8 0 1121 12z" },
  ].filter((x) => x !== null);
  const details = [
    c.phone ? ["Phone", c.phone] : null,
    c.email ? ["Email", c.email] : null,
    c.address ? ["Office", c.address] : null,
  ].filter((x): x is [string, string] => x !== null);

  return (
    <>
      <HelpSearchAndFaq
        channels={
          <section className="px-5 pb-24 sm:px-6 sm:pb-[110px]" aria-label="Contact channels">
            <div className="mx-auto grid max-w-[1240px] grid-cols-[repeat(auto-fit,minmax(min(220px,100%),1fr))] gap-3.5">
              {channels.map((ch) => (
                <Reveal key={ch.t} as="a" href={ch.href} target={ch.href.startsWith("http") ? "_blank" : undefined} rel="noreferrer" className="mv-lift block rounded-[22px] border border-white/8 bg-mv-surface-1 p-7">
                  <span className="grid size-[50px] place-items-center rounded-[14px] bg-mv-crimson/12">
                    <Icon d={ch.icon} stroke="#FF4D5E" className="size-6" />
                  </span>
                  <span className="mt-5 block font-display text-[19px] font-semibold">{ch.t}</span>
                  <span className="mt-1.5 block break-all text-sm text-mv-muted">{ch.d}</span>
                </Reveal>
              ))}
            </div>
          </section>
        }
      />
      <section id="contact" className="scroll-mt-24 rounded-t-[40px] bg-mv-ivory px-5 py-24 text-mv-ink-3 sm:px-6 sm:py-[110px]">
        <div className="mx-auto flex max-w-[1240px] flex-wrap gap-14">
          <Reveal className="flex-[1_1_320px]">
            <p className="text-[13px] font-semibold uppercase tracking-[0.2em] text-mv-crimson-deep">Contact form</p>
            <h2 className="mt-[18px] font-display text-[clamp(34px,4.2vw,58px)] font-bold leading-[1.04] tracking-[-0.04em]">Don’t hesitate to reach out.</h2>
            <p className="mt-5 text-[17px] leading-[1.7] text-mv-faint">Fill in the form and the right person on our team will reply as fast as possible.</p>
            {details.length ? (
              <dl className="mt-9 flex flex-col gap-3.5 rounded-3xl border border-mv-ink-3/8 bg-white p-7 text-[15px] text-mv-slate">
                {details.map(([k, v]) => (
                  <div key={k} className="flex flex-wrap gap-1.5">
                    <dt className="font-bold">{k}</dt>
                    <dd className="break-all">· {v}</dd>
                  </div>
                ))}
              </dl>
            ) : null}
          </Reveal>
          <ContactForm />
        </div>
      </section>
      <div className="h-20 bg-mv-ivory" />
    </>
  );
}
