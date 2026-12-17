// Server components only (uses Next fetch caching).
import type { FunctionReturnType } from "convex/server";
import type { api } from "@/convex/_generated/api";

// Marketing pages read public data through Convex's HTTP query API so Next can cache it (ISR). `fetchQuery`
// would force `no-store` and make every marketing page dynamic. On failure the pages fall back to empty values
// and hide the affected blocks — never invented numbers.
export type PublicSettings = FunctionReturnType<typeof api.public.settings>;
export type ActivityRow = FunctionReturnType<typeof api.public.activityFeed>[number];

const EMPTY: PublicSettings = {
  contact: { phone: "", email: "", whatsapp: "", telegram: "", address: "" },
  company: { legalName: "", rcNumber: "", jurisdiction: "", incorporatedOn: "", regulator: "", licenceNumber: "" },
  referralBps: 0,
  showActivityFeed: false,
};

async function convexQuery<T>(path: string, revalidate: number): Promise<T | null> {
  const url = process.env.NEXT_PUBLIC_CONVEX_URL;
  if (!url) return null;
  try {
    const res = await fetch(`${url}/api/query`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ path, args: {}, format: "json" }),
      next: { revalidate, tags: ["public"] },
    });
    if (!res.ok) return null;
    const body = (await res.json()) as { status: string; value?: T };
    return body.status === "success" ? (body.value ?? null) : null;
  } catch {
    return null;
  }
}

export async function getPublicSettings(): Promise<PublicSettings> {
  return (await convexQuery<PublicSettings>("public:settings", 300)) ?? EMPTY;
}

export async function getActivityFeed(): Promise<ActivityRow[]> {
  return (await convexQuery<ActivityRow[]>("public:activityFeed", 60)) ?? [];
}
