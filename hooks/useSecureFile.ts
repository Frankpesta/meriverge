"use client";

import { useAuthToken } from "@convex-dev/auth/react";
import { useEffect, useState } from "react";

// Fetches a private file from the authenticated Convex endpoint (convex/http.ts /files/<id>) and exposes it as a
// short-lived blob: URL that is revoked on unmount (docs/10 §3 — no long-lived public URLs for KYC files).
const SITE = process.env.NEXT_PUBLIC_CONVEX_SITE_URL;

type FileState = { url: string | null; error: string | null; loading: boolean };

export function useSecureFile(storageId: string | null): FileState {
  const token = useAuthToken();
  const [result, setResult] = useState<{ id: string; url: string | null; error: string | null } | null>(null);

  useEffect(() => {
    if (!storageId || !token || !SITE) return;
    let objectUrl: string | null = null;
    let cancelled = false;
    fetch(`${SITE}/files/${storageId}`, { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) throw new Error(res.status === 404 ? "File unavailable" : `Couldn't load file (${res.status})`);
        objectUrl = URL.createObjectURL(await res.blob());
        if (!cancelled) setResult({ id: storageId, url: objectUrl, error: null });
      })
      .catch((err: unknown) => {
        if (!cancelled) setResult({ id: storageId, url: null, error: err instanceof Error ? err.message : "Couldn't load file" });
      });
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
    // Token refreshes shouldn't refetch an already-loaded file.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storageId, !!token]);

  if (!storageId) return { url: null, error: null, loading: false };
  if (!SITE) return { url: null, error: "NEXT_PUBLIC_CONVEX_SITE_URL is not set", loading: false };
  if (result?.id !== storageId) return { url: null, error: null, loading: true };
  return { url: result.url, error: result.error, loading: false };
}
