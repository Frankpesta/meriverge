import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { legalDocs, legalUpdated } from "@/content/legal";
import { LEGAL_CONTENT } from "@/content/legal/index";

// docs/07 §2 /legal/[doc]: standalone readable page per document, print-friendly.
export function generateStaticParams() {
  return legalDocs.map((d) => ({ doc: d.slug }));
}
export const dynamicParams = false;

export async function generateMetadata({ params }: PageProps<"/legal/[doc]">): Promise<Metadata> {
  const { doc } = await params;
  const d = legalDocs.find((x) => x.slug === doc);
  return d ? { title: d.title, description: d.summary, alternates: { canonical: `/legal/${d.slug}` } } : {};
}

export default async function LegalDoc({ params }: PageProps<"/legal/[doc]">) {
  const { doc } = await params;
  const d = legalDocs.find((x) => x.slug === doc);
  if (!d) notFound();
  const Body = LEGAL_CONTENT[d.slug];
  return (
    <article className="mx-auto max-w-[780px] px-5 py-16 sm:px-6 sm:py-24 print:max-w-none print:py-0">
      <Link href="/legal" className="mv-ul text-sm font-semibold text-mv-rose print:hidden">
        ← All legal documents
      </Link>
      <p className="mt-8 font-mono text-[13px] text-mv-rose print:text-black">
        Last updated · {legalUpdated} · {d.version}
      </p>
      <h1 className="mt-4 font-display text-[clamp(36px,5vw,56px)] font-bold leading-[1.02] tracking-[-0.035em] print:text-black">{d.title}</h1>
      <p className="mt-5 text-lg leading-[1.7] text-mv-text-3 print:text-black">{d.summary}</p>
      <div className="mv-legal mt-10">
        <Body />
      </div>
    </article>
  );
}
