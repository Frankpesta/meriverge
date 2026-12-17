"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";

// Legal.dc.html document list + reader. Every document is server-rendered MDX; the list only switches which shows.
export type ReaderDoc = { slug: string; title: string; version: string; summary: string; body: ReactNode };

export function LegalReader({ docs, updated }: { docs: ReaderDoc[]; updated: string }) {
  const [sel, setSel] = useState(0);
  const cur = docs[sel];
  return (
    <div className="mx-auto flex max-w-[1240px] flex-wrap items-start gap-10">
      <nav aria-label="Legal documents" className="mv-rv flex flex-[1_1_260px] flex-col gap-1.5">
        <p className="mb-2.5 text-xs font-semibold uppercase tracking-[0.18em] text-mv-dim">Documents</p>
        {docs.map((d, i) => (
          <button
            key={d.slug}
            type="button"
            aria-current={i === sel ? "page" : undefined}
            onClick={() => setSel(i)}
            className={cn("flex items-center justify-between rounded-[14px] border px-[18px] py-4 text-left text-[15px] font-semibold", i === sel ? "border-mv-crimson/50 bg-mv-surface-2 text-white" : "border-transparent text-mv-text-3 hover:text-white")}
          >
            {d.title}
            <span className="font-mono text-[11px] text-mv-dim">{d.version}</span>
          </button>
        ))}
      </nav>
      <article className="mv-rvs min-h-[520px] min-w-0 flex-[3_1_520px] rounded-[28px] border border-white/8 bg-mv-surface-0 p-6 sm:p-12" aria-labelledby="legal-title">
        <div key={cur.slug} className="mv-hero-in">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <span className="font-mono text-[13px] text-mv-rose">
              Last updated · {updated} · {cur.version}
            </span>
            <Link href={`/legal/${cur.slug}`} className="rounded-[10px] border border-white/14 px-4 py-2.5 text-[13px] font-semibold hover:bg-white/5">
              Open printable page
            </Link>
          </div>
          <h2 id="legal-title" className="mt-5 font-display text-[clamp(32px,3.6vw,48px)] font-bold tracking-[-0.035em]">
            {cur.title}
          </h2>
          <p className="mt-[18px] max-w-[700px] text-[17px] leading-[1.75] text-mv-text-3">{cur.summary}</p>
          <div className="mv-legal mt-8">{cur.body}</div>
        </div>
      </article>
    </div>
  );
}
