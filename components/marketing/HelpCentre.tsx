"use client";

import { Plus, Search } from "lucide-react";
import { useId, useMemo, useState, type ReactNode } from "react";
import { faq, type FaqCategory } from "@/content/faq";
import { cn } from "@/lib/utils";

// Help.dc.html hero search + FAQ (category chips, accordion). Search filters across all categories, client-side.
const CATS = Object.keys(faq) as FaqCategory[];

/** `channels` (server-rendered from settings) sits between the hero and the FAQ, as in the design. */
export function HelpSearchAndFaq({ channels }: { channels: ReactNode }) {
  const id = useId();
  const [query, setQuery] = useState("");
  const [cat, setCat] = useState<FaqCategory>(CATS[0]);
  const [open, setOpen] = useState<string | null>(faq[CATS[0]][0][0]);
  const q = query.trim().toLowerCase();
  const list = useMemo(
    () => (q ? CATS.flatMap((c) => faq[c].filter(([qq, a]) => `${qq} ${a}`.toLowerCase().includes(q))) : [...faq[cat]]),
    [q, cat],
  );

  return (
    <>
      <section className="relative px-5 pb-16 pt-16 text-center sm:px-6 sm:pt-24">
        <div className="pointer-events-none absolute left-1/2 top-[-200px] h-[600px] w-[900px] -translate-x-1/2 rounded-full bg-[radial-gradient(ellipse,rgba(215,38,61,.2),transparent_65%)]" />
        <div className="relative mx-auto max-w-[820px]">
          <p className="mv-hero-in text-[13px] font-semibold uppercase tracking-[0.2em] text-mv-ember">Help centre</p>
          <h1 className="mv-hero-in mt-[22px] font-display text-[clamp(48px,6.4vw,92px)] font-bold leading-[0.98] tracking-[-0.045em]" style={{ animationDelay: "100ms" }}>
            How can we help?
          </h1>
          <form
            role="search"
            onSubmit={(e) => {
              e.preventDefault();
              document.getElementById("faq")?.scrollIntoView({ behavior: "smooth" });
            }}
            className="mv-hero-in mx-auto mt-10 flex max-w-[620px] items-center gap-3.5 rounded-[18px] border border-white/12 bg-mv-surface-1 py-2 pl-[22px] pr-2 focus-within:border-mv-crimson"
            style={{ animationDelay: "200ms" }}
          >
            <Search className="size-5 shrink-0 text-mv-dim" aria-hidden="true" />
            <label htmlFor={`${id}-q`} className="sr-only">
              Search help articles
            </label>
            <input id={`${id}-q`} type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search deposits, withdrawals, verification…" className="min-w-0 flex-1 bg-transparent py-3 text-base focus:outline-none" />
            <button type="submit" className="rounded-xl bg-mv-crimson px-[18px] py-3 text-sm font-semibold text-white">
              Search
            </button>
          </form>
        </div>
      </section>
      {channels}
      <section id="faq" className="scroll-mt-24 px-5 pb-24 sm:px-6 sm:pb-[120px]">
        <div className="mx-auto flex max-w-[1240px] flex-wrap gap-14">
          <div className="mv-rv flex-[1_1_300px]">
            <p className="text-[13px] font-semibold uppercase tracking-[0.2em] text-mv-ember">Knowledge base</p>
            <h2 className="mt-[18px] font-display text-[clamp(34px,4vw,54px)] font-bold leading-[1.05] tracking-[-0.035em]">Frequently asked questions</h2>
            <div className="mt-8 flex flex-wrap gap-2" role="group" aria-label="FAQ category">
              {CATS.map((k) => (
                <button
                  key={k}
                  type="button"
                  aria-pressed={!q && k === cat}
                  onClick={() => {
                    setQuery("");
                    setCat(k);
                    setOpen(faq[k][0][0]);
                  }}
                  className={cn("rounded-full border px-4 py-2.5 text-sm font-semibold", !q && k === cat ? "border-mv-text bg-mv-text text-mv-ink" : "border-white/14 text-mv-text-2 hover:text-white")}
                >
                  {k}
                </button>
              ))}
            </div>
            <p className="mt-8 leading-[1.65] text-mv-muted">
              Can’t find it?{" "}
              <a href="#contact" className="mv-ul text-mv-rose">
                Send us a message
              </a>{" "}
              — a real person will reply.
            </p>
          </div>
          <div className="flex min-w-0 flex-[2_1_520px] flex-col gap-3" aria-live="polite">
            {list.length === 0 ? <p className="rounded-[20px] border border-white/8 bg-mv-surface-0 p-6 text-mv-muted">No answers match “{query}”. Try another word, or send us a message below.</p> : null}
            {list.map(([question, answer], i) => {
              const isOpen = open === question;
              const pid = `${id}-a-${i}`;
              return (
                <div key={question} className={cn("rounded-[20px] border transition-colors duration-300", isOpen ? "border-mv-crimson/45 bg-mv-surface-2" : "border-white/8 bg-mv-surface-0")}>
                  <h3>
                    <button type="button" aria-expanded={isOpen} aria-controls={pid} onClick={() => setOpen(isOpen ? null : question)} className="flex w-full items-center justify-between gap-5 px-[26px] py-6 text-left font-display text-lg font-semibold">
                      {question}
                      <span className={cn("grid size-[34px] shrink-0 place-items-center rounded-full border border-white/18 transition-transform duration-300", isOpen && "rotate-45")} aria-hidden="true">
                        <Plus className="size-3.5" />
                      </span>
                    </button>
                  </h3>
                  <div id={pid} hidden={!isOpen}>
                    <p className="max-w-[720px] px-[26px] pb-[26px] text-[15px] leading-[1.75] text-mv-text-3">{answer}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </>
  );
}
