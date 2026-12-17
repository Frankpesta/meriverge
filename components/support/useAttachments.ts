"use client";

import { useMutation } from "convex/react";
import { useState } from "react";
import { toast } from "sonner";
import { ACCEPT_TYPES, MAX_BYTES } from "@/components/forms/FileDrop";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";

// Ticket attachments (docs/04 §12): images/PDF ≤ 10 MB, up to 3 per message. The server re-validates on claim.
export type PendingFile = { key: string; name: string; storageId: Id<"_storage"> | null };
export const MAX_FILES = 3;

export function useAttachments() {
  const generate = useMutation(api.files.generateUploadUrl);
  const register = useMutation(api.files.registerUpload);
  const discard = useMutation(api.files.discardUpload);
  const [files, setFiles] = useState<PendingFile[]>([]);

  async function add(list: FileList | null) {
    if (!list) return;
    const picked = Array.from(list).slice(0, MAX_FILES - files.length);
    if (list.length > picked.length) toast.error(`Attach up to ${MAX_FILES} files per message.`);
    for (const file of picked) {
      if (!ACCEPT_TYPES.includes(file.type)) {
        toast.error(`${file.name}: use a JPG, PNG, WEBP or PDF.`);
        continue;
      }
      if (file.size > MAX_BYTES) {
        toast.error(`${file.name} is larger than 10 MB.`);
        continue;
      }
      const key = `${file.name}-${Date.now()}-${Math.random()}`;
      setFiles((f) => [...f, { key, name: file.name, storageId: null }]);
      try {
        const url = await generate({ purpose: "ticket" });
        const res = await fetch(url, { method: "POST", headers: { "Content-Type": file.type }, body: file });
        if (!res.ok) throw new Error(`Upload failed (${res.status})`);
        const { storageId } = (await res.json()) as { storageId: Id<"_storage"> };
        await register({ storageId, purpose: "ticket" });
        setFiles((f) => f.map((x) => (x.key === key ? { ...x, storageId } : x)));
      } catch (err) {
        setFiles((f) => f.filter((x) => x.key !== key));
        toast.error(err instanceof Error ? err.message : "Upload failed");
      }
    }
  }

  function remove(key: string) {
    const f = files.find((x) => x.key === key);
    if (f?.storageId) void discard({ storageId: f.storageId });
    setFiles((all) => all.filter((x) => x.key !== key));
  }

  return {
    files,
    add,
    remove,
    reset: () => setFiles([]),
    uploading: files.some((f) => f.storageId === null),
    ids: files.flatMap((f) => (f.storageId ? [f.storageId] : [])),
  };
}
