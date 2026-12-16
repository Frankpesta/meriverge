"use client";

import { Download, ExternalLink, FileText, RotateCw, ZoomIn, ZoomOut } from "lucide-react";
import { useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { useSecureFile } from "@/hooks/useSecureFile";
import { cn } from "@/lib/utils";

type Doc = { label: string; storageId: string; contentType: string };

// docs/06 §3/§4: document tiles → full viewer with zoom/rotate for images; PDFs inline via <object> + download.
function Tile({ doc, onOpen }: { doc: Doc; onOpen: () => void }) {
  const { url, error, loading } = useSecureFile(doc.storageId);
  const isPdf = doc.contentType === "application/pdf";
  return (
    <figure className="m-0 rounded-2xl border border-white/8 bg-mv-ink-2 p-3 transition-[transform,border-color] duration-300 hover:scale-[1.02] hover:border-mv-crimson/50 motion-reduce:hover:scale-100">
      <button type="button" onClick={onOpen} className="block w-full cursor-zoom-in" aria-label={`Open ${doc.label}`}>
        <div className="grid aspect-[3/2] w-full place-items-center overflow-hidden rounded-[10px] bg-white/4 text-xs text-mv-muted">
          {loading ? (
            <span className="size-full animate-pulse bg-white/5" />
          ) : error ? (
            <span className="px-3 text-center">{error}</span>
          ) : isPdf ? (
            <FileText className="size-10 text-mv-ember" aria-hidden="true" />
          ) : (
            // eslint-disable-next-line @next/next/no-img-element -- private blob URL
            <img src={url ?? ""} alt="" className="size-full object-cover" />
          )}
        </div>
      </button>
      <figcaption className="mt-2.5 flex justify-between text-[13px]">
        <span className="font-semibold">{doc.label}</span>
        <button type="button" onClick={onOpen} className="text-mv-rose hover:underline">
          Open ↗
        </button>
      </figcaption>
    </figure>
  );
}

function Viewer({ doc, onClose }: { doc: Doc; onClose: () => void }) {
  const { url, error, loading } = useSecureFile(doc.storageId);
  const [zoom, setZoom] = useState(1);
  const [rotate, setRotate] = useState(0);
  const isPdf = doc.contentType === "application/pdf";
  const tool = "grid size-10 place-items-center rounded-xl border border-white/10 text-mv-text-2 hover:bg-white/5";
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="flex h-[90dvh] w-[96vw] max-w-5xl flex-col gap-3 rounded-2xl border-white/10 bg-mv-ink p-4 sm:max-w-5xl">
        <div className="flex flex-wrap items-center gap-2 pr-10">
          <DialogTitle className="flex-1 font-display text-base">{doc.label}</DialogTitle>
          <DialogDescription className="sr-only">Document viewer</DialogDescription>
          {!isPdf ? (
            <>
              <button type="button" className={tool} aria-label="Zoom out" onClick={() => setZoom((z) => Math.max(0.5, z - 0.25))}>
                <ZoomOut className="size-4" aria-hidden="true" />
              </button>
              <span className="w-12 text-center text-xs tabular text-mv-muted">{Math.round(zoom * 100)}%</span>
              <button type="button" className={tool} aria-label="Zoom in" onClick={() => setZoom((z) => Math.min(4, z + 0.25))}>
                <ZoomIn className="size-4" aria-hidden="true" />
              </button>
              <button type="button" className={tool} aria-label="Rotate" onClick={() => setRotate((r) => (r + 90) % 360)}>
                <RotateCw className="size-4" aria-hidden="true" />
              </button>
            </>
          ) : null}
          {url ? (
            <a href={url} download={`${doc.label}.${isPdf ? "pdf" : doc.contentType.split("/")[1]}`} className={tool} aria-label="Download">
              <Download className="size-4" aria-hidden="true" />
            </a>
          ) : null}
        </div>
        <div className="min-h-0 flex-1 overflow-auto rounded-xl bg-black/40">
          {loading ? (
            <div className="grid size-full place-items-center text-sm text-mv-muted">Loading…</div>
          ) : error || !url ? (
            <div className="grid size-full place-items-center text-sm text-mv-danger">{error ?? "Unavailable"}</div>
          ) : isPdf ? (
            <object data={url} type="application/pdf" className="size-full" aria-label={doc.label}>
              <div className="grid size-full place-items-center p-6 text-center text-sm text-mv-muted">
                <p>
                  Your browser can&apos;t show PDFs inline.{" "}
                  <a href={url} target="_blank" rel="noopener" className="inline-flex items-center gap-1 font-semibold text-mv-rose">
                    Open it in a new tab <ExternalLink className="size-3.5" aria-hidden="true" />
                  </a>
                </p>
              </div>
            </object>
          ) : (
            <div className="grid min-h-full place-items-center p-4">
              {/* eslint-disable-next-line @next/next/no-img-element -- private blob URL */}
              <img
                src={url}
                alt={doc.label}
                className="max-w-none origin-center transition-transform duration-200"
                style={{ transform: `rotate(${rotate}deg) scale(${zoom})`, maxHeight: zoom === 1 ? "78dvh" : undefined }}
              />
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function DocumentGrid({ docs, className }: { docs: Doc[]; className?: string }) {
  const [open, setOpen] = useState<Doc | null>(null);
  return (
    <>
      <div className={cn("grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-3", className)}>
        {docs.map((d) => (
          <Tile key={d.storageId} doc={d} onOpen={() => setOpen(d)} />
        ))}
      </div>
      {open ? <Viewer doc={open} onClose={() => setOpen(null)} /> : null}
    </>
  );
}
