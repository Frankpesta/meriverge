import Link from "next/link";
import { Logo } from "@/components/brand/Logo";
import type { PublicSettings } from "@/lib/publicData";
import { NewsletterForm } from "./NewsletterForm";

// Footer.dc.html: crimson CTA card with converging lines, brand + newsletter, link columns, risk warning,
// company block from settings (never hardcoded, never placeholders), © year, legal links.
const COLS = [
  { h: "Company", l: [["About us", "/about"], ["Legal & compliance", "/legal"], ["Contact", "/help#contact"]] },
  { h: "Services", l: [["Asset management", "/services"], ["Stocks & shares", "/services"], ["Retirement planning", "/services"], ["Market insights", "/services"]] },
  { h: "Markets", l: [["Forex", "/markets"], ["Crypto", "/markets"], ["Metals", "/markets"], ["Energy", "/markets"], ["Real estate", "/services"]] },
  { h: "More", l: [["EV charging spots", "/services"], ["FAQs", "/help"], ["Open account", "/sign-up"]] },
] as const;

export function CtaCard() {
  return (
    <div className="px-5 sm:px-6">
      <div className="mv-rvs relative mx-auto max-w-[1240px] overflow-hidden rounded-[28px] bg-mv-crimson px-7 py-14 sm:rounded-[36px] sm:px-14 sm:py-20">
        <svg viewBox="0 0 600 400" className="pointer-events-none absolute -right-16 -top-10 w-[640px] opacity-22" aria-hidden="true">
          <g fill="none" stroke="#fff" strokeWidth="1.5">
            <path className="mv-drw" pathLength={1} d="M0 40 C260 40 280 220 340 220" />
            <path className="mv-drw" pathLength={1} d="M0 120 C250 120 290 220 340 220" />
            <path className="mv-drw" pathLength={1} d="M0 220 H340" />
            <path className="mv-drw" pathLength={1} d="M0 320 C250 320 290 220 340 220" />
            <path className="mv-drw" pathLength={1} d="M340 220 C420 220 440 60 600 40" strokeWidth="3" />
          </g>
        </svg>
        <div className="relative max-w-[680px]">
          <h2 className="font-display text-[clamp(40px,5.4vw,76px)] font-bold leading-[0.98] tracking-[-0.045em] text-white">Take the right direction.</h2>
          <p className="mt-[22px] text-lg leading-relaxed text-mv-blush">Open your Meriverge account in minutes and put your capital to work across five markets.</p>
          <div className="mt-9 flex flex-wrap gap-3">
            <Link href="/sign-up" className="mv-btn rounded-[14px] bg-white px-7 py-[17px] font-bold text-mv-crimson-ink">
              Create account
            </Link>
            <Link href="/help#contact" className="mv-btn rounded-[14px] border border-white/50 px-7 py-[17px] font-semibold text-white">
              Talk to an advisor
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

export function Footer({ settings, cta = true }: { settings: PublicSettings; cta?: boolean }) {
  const c = settings.company;
  const year = new Date().getUTCFullYear();
  const companyLine = [
    c.legalName || "Meriverge",
    c.rcNumber ? `registration number ${c.rcNumber}` : "",
    c.jurisdiction ? `registered in ${c.jurisdiction}` : "",
  ]
    .filter(Boolean)
    .join(", ");
  return (
    <footer className="bg-mv-ink text-mv-text">
      {cta ? <CtaCard /> : null}
      <div className="mx-auto max-w-[1240px] px-5 pb-10 pt-[88px] sm:px-6">
        <div className="flex flex-wrap gap-x-10 gap-y-12">
          <div className="flex-[1_1_280px]">
            <Logo size={34} />
            <p className="mt-5 max-w-[300px] text-sm leading-[1.7] text-mv-muted">Capital, converged. Crypto, forex, metals, energy and real estate in one secure account.</p>
            <NewsletterForm />
          </div>
          {COLS.map((col) => (
            <div key={col.h} className="flex-[0_1_160px]">
              <h2 className="text-xs font-semibold uppercase tracking-[0.18em] text-mv-dim">{col.h}</h2>
              <ul className="mt-[18px] flex flex-col gap-3 text-sm">
                {col.l.map(([t, href]) => (
                  <li key={t}>
                    <Link href={href} className="mv-ul text-mv-text-2">
                      {t}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <div className="mt-16 grid grid-cols-1 gap-7 border-t border-white/8 pt-8 text-xs leading-[1.75] text-mv-dim md:grid-cols-2">
          <p>
            <strong className="uppercase tracking-[0.12em] text-mv-text-3">Risk warning.</strong> Investing in digital assets, foreign exchange, commodities and property carries risk. The value of investments can go down as well as up, and
            you may get back less than you invest. Past performance is not a guide to future returns. Consider whether investing suits your circumstances and seek independent advice if unsure.
          </p>
          <p>
            <strong className="uppercase tracking-[0.12em] text-mv-text-3">Company.</strong> {companyLine}.{settings.contact.address ? ` Registered office: ${settings.contact.address}.` : ""}
            {c.regulator ? ` Regulated by ${c.regulator}${c.licenceNumber ? ` (licence ${c.licenceNumber})` : ""}.` : ""} Nothing on this site is an offer in any jurisdiction where it would be unlawful.
          </p>
        </div>
        <div className="mt-8 flex flex-wrap justify-between gap-4 text-[13px] text-mv-dim">
          <span>© 2023 – {year} Meriverge. All rights reserved.</span>
          <span className="flex gap-5">
            <Link href="/legal/privacy" className="text-mv-muted hover:text-mv-text">
              Privacy
            </Link>
            <Link href="/legal/terms" className="text-mv-muted hover:text-mv-text">
              Terms
            </Link>
            <Link href="/legal/cookies" className="text-mv-muted hover:text-mv-text">
              Cookies
            </Link>
          </span>
        </div>
      </div>
    </footer>
  );
}
