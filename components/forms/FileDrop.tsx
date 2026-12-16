"use client";

import { useMutation } from "convex/react";
import { Camera, FileText, RefreshCw, Trash2, Upload } from "lucide-react";
import { useEffect, useId, useRef, useState, type DragEvent } from "react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { cn } from "@/lib/utils";

// docs/08 §5 FileDrop + docs/05 §1 upload tiles: drag-and-drop / browse, camera capture on mobile, thumbnail or
// PDF icon, progress bar, replace/remove, client checks. The server re-validates everything (convex/lib/files.ts).

export const ACCEPT_TYPES = ["image/jpeg", "image/png", "image/webp", "application/pdf"];
export const MAX_BYTES = 10 * 1024 * 1024;

type Purpose = "kyc" | "deposit" | "ticket";
type State =
  | { kind: "empty" }
  | { kind: "uploading"; name: string; progress: number; preview?: string }
  | { kind: "done"; name: string; preview?: string; isPdf: boolean }
  | { kind: "error"; message: string };

function uploadWithProgress(url: string, file: File, onProgress: (p: number) => void): Promise<string> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", url);
    xhr.setRequestHeader("Content-Type", file.type);
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(Math.round((e.loaded / e.total) * 100));
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          resolve((JSON.parse(xhr.responseText) as { storageId: string }).storageId);
        } catch {
          reject(new Error("Unexpected upload response"));
        }
      } else reject(new Error(`Upload failed (${xhr.status})`));
    };
    xhr.onerror = () => reject(new Error("Network error during upload"));
    xhr.send(file);
  });
}

export function FileDrop({
  label,
  hint = "JPG, PNG or PDF · max 10 MB",
  purpose,
  value,
  onChange,
  variant = "tile",
  allowCamera = true,
  invalid,
  describedBy,
}: {
  label: string;
  hint?: string;
  purpose: Purpose;
  value: Id<"_storage"> | null;
  onChange: (id: Id<"_storage"> | null) => void;
  variant?: "tile" | "row";
  allowCamera?: boolean;
  invalid?: boolean;
  describedBy?: string;
}) {
  const generateUploadUrl = useMutation(api.files.generateUploadUrl);
  const registerUpload = useMutation(api.files.registerUpload);
  const discardUpload = useMutation(api.files.discardUpload);
  const inputId = useId();
  const cameraRef = useRef<HTMLInputElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [rawState, setState] = useState<State>({ kind: "empty" });
  const [dragging, setDragging] = useState(false);
  const previewRef = useRef<string | undefined>(undefined);
  // If the parent cleared the value (e.g. passport selected → back hidden), show the empty tile.
  const state: State = value === null && rawState.kind === "done" ? { kind: "empty" } : rawState;

  useEffect(() => () => {
    if (previewRef.current) URL.revokeObjectURL(previewRef.current);
  }, []);

  async function handle(file: File | undefined) {
    if (!file) return;
    if (!ACCEPT_TYPES.includes(file.type)) {
      setState({ kind: "error", message: "Use a JPG, PNG, WEBP or PDF file." });
      return;
    }
    if (file.size > MAX_BYTES) {
      setState({ kind: "error", message: "That file is larger than 10 MB." });
      return;
    }
    const previous = value;
    if (previewRef.current) URL.revokeObjectURL(previewRef.current);
    const preview = file.type.startsWith("image/") ? URL.createObjectURL(file) : undefined;
    previewRef.current = preview;
    setState({ kind: "uploading", name: file.name, progress: 0, preview });
    try {
      const url = await generateUploadUrl({ purpose });
      const storageId = (await uploadWithProgress(url, file, (p) =>
        setState({ kind: "uploading", name: file.name, progress: p, preview }),
      )) as Id<"_storage">;
      await registerUpload({ storageId, purpose });
      setState({ kind: "done", name: file.name, preview, isPdf: file.type === "application/pdf" });
      onChange(storageId);
      if (previous) void discardUpload({ storageId: previous });
    } catch (err) {
      setState({ kind: "error", message: err instanceof Error ? err.message : "Upload failed. Please try again." });
      onChange(previous);
    }
  }

  function onDrop(e: DragEvent) {
    e.preventDefault();
    setDragging(false);
    void handle(e.dataTransfer.files[0]);
  }

  function remove() {
    if (value) void discardUpload({ storageId: value });
    onChange(null);
    setState({ kind: "empty" });
  }

  const done = state.kind === "done";
  const busy = state.kind === "uploading";
  const frame = cn(
    "relative rounded-2xl border-[1.5px] border-dashed transition-colors",
    done ? "border-mv-signal/50 bg-mv-signal/4" : "border-white/18 bg-white/1.5 hover:border-mv-ember hover:bg-mv-crimson/6",
    dragging && "border-mv-ember bg-mv-crimson/8",
    (invalid || state.kind === "error") && !done && "border-mv-danger/60",
  );

  const body = done ? (
    state.preview ? (
      // eslint-disable-next-line @next/next/no-img-element -- local blob preview
      <img src={state.preview} alt={`${label} preview`} className="h-[120px] w-full rounded-[10px] object-cover" />
    ) : (
      <div className="grid h-[120px] place-items-center rounded-[10px] bg-white/4">
        <FileText className="size-9 text-mv-ember" aria-hidden="true" />
      </div>
    )
  ) : busy ? (
    <div className="flex h-[120px] flex-col justify-center gap-3 px-2">
      <p className="truncate text-sm text-mv-text-2">{state.name}</p>
      <div className="h-1.5 overflow-hidden rounded-full bg-white/8" role="progressbar" aria-valuenow={state.progress} aria-valuemin={0} aria-valuemax={100} aria-label={`Uploading ${label}`}>
        <div className="h-full rounded-full bg-mv-ember transition-[width]" style={{ width: `${state.progress}%` }} />
      </div>
      <p className="text-xs text-mv-dim">{state.progress}%</p>
    </div>
  ) : (
    <div className="grid h-[120px] place-items-center text-center">
      <div>
        <Upload className="mx-auto size-[30px] text-mv-ember" strokeWidth={1.8} aria-hidden="true" />
        <p className="mt-2 text-[13px] text-mv-text-2">
          Drop file or <span className="font-semibold text-mv-rose">browse</span>
        </p>
        <p className="mt-1 text-xs text-mv-dim">{hint}</p>
      </div>
    </div>
  );

  return (
    <div>
      <div
        className={cn(frame, variant === "tile" ? "p-[18px]" : "p-5")}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
      >
        <label htmlFor={inputId} className={cn("block", busy ? "cursor-progress" : "cursor-pointer")}>
          {variant === "row" && !done && !busy ? (
            <span className="flex items-center gap-4">
              <span className="grid size-[52px] shrink-0 place-items-center rounded-[14px] bg-mv-crimson/12">
                <FileText className="size-6 text-mv-ember" strokeWidth={1.8} aria-hidden="true" />
              </span>
              <span>
                <span className="block text-sm font-semibold">{label}</span>
                <span className="mt-0.5 block text-xs text-mv-dim">{hint}</span>
              </span>
            </span>
          ) : (
            body
          )}
          <input
            id={inputId}
            ref={fileRef}
            type="file"
            accept={ACCEPT_TYPES.join(",")}
            className="sr-only"
            disabled={busy}
            aria-label={`Upload ${label}`}
            aria-describedby={describedBy}
            onChange={(e) => {
              void handle(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
        </label>
        {(variant === "tile" || done || busy) && (
          <div className="mt-3 flex items-center justify-between gap-2 text-[13px]">
            <span className="font-semibold">{label}</span>
            {done ? <span className="truncate text-mv-pill-success">✓ {state.name}</span> : null}
          </div>
        )}
        {done ? (
          <div className="mt-2 flex gap-2">
            <button type="button" onClick={() => fileRef.current?.click()} className="inline-flex min-h-9 items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold text-mv-text-2 hover:bg-white/5">
              <RefreshCw className="size-3.5" aria-hidden="true" /> Replace
            </button>
            <button type="button" onClick={remove} className="inline-flex min-h-9 items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold text-mv-pill-danger hover:bg-mv-danger/10">
              <Trash2 className="size-3.5" aria-hidden="true" /> Remove
            </button>
          </div>
        ) : null}
      </div>
      {allowCamera && !done && !busy ? (
        <>
          <button
            type="button"
            onClick={() => cameraRef.current?.click()}
            className="mt-2 inline-flex min-h-10 items-center gap-2 rounded-lg px-2 text-[13px] font-semibold text-mv-rose hover:bg-white/4 md:hidden"
          >
            <Camera className="size-4" aria-hidden="true" /> Take photo
          </button>
          <input
            ref={cameraRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="sr-only"
            tabIndex={-1}
            aria-hidden="true"
            onChange={(e) => {
              void handle(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
        </>
      ) : null}
      {state.kind === "error" ? (
        <p role="alert" className="mt-2 text-[13px] text-mv-danger">
          {state.message}
        </p>
      ) : null}
    </div>
  );
}
