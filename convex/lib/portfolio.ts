import type { Doc } from "../_generated/dataModel";

// Daily portfolio series from ledger `after` snapshots (one point per UTC day, D49). Shared by the user
// dashboard and the admin user profile.
export const DAY = 86_400_000;
export const dayStart = (ms: number) => Math.floor(ms / DAY) * DAY;

export type SeriesPoint = { t: number; total: number; invested: number; available: number; earned: number };

/** `entries` oldest first. */
export function buildPortfolio(entries: Doc<"ledgerEntries">[], nowMs: number) {
  const byDay = new Map<number, Omit<SeriesPoint, "t">>();
  let earned = 0;
  const now = new Date(nowMs);
  const monthStart = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1);
  const yearStart = Date.UTC(now.getUTCFullYear(), 0, 1);
  let totalAtMonthStart: number | null = null;
  let earningsThisMonth = 0;
  const monthly = Array.from({ length: 12 }, (_, m) => ({ month: m, cents: 0 }));
  for (const e of entries) {
    const a = e.after;
    const t = a.available + a.earnings + a.invested + a.pendingWithdrawal;
    if (e.type === "earning") {
      earned += e.dEarnings;
      if (e.createdAt >= monthStart) earningsThisMonth += e.dEarnings;
      if (e.createdAt >= yearStart) monthly[new Date(e.createdAt).getUTCMonth()].cents += e.dEarnings;
    }
    if (e.createdAt < monthStart) totalAtMonthStart = t;
    byDay.set(dayStart(e.createdAt), { total: t, invested: a.invested, available: a.available, earned });
  }
  const days = [...byDay.keys()].sort((x, y) => x - y);
  const series: SeriesPoint[] = [];
  if (days.length) {
    // Start at zero the day before the first activity (the balance really was $0 then), so even a
    // brand-new account draws a line rather than a single invisible point.
    series.push({ t: days[0] - DAY, total: 0, invested: 0, available: 0, earned: 0 });
    // Fill gaps so the chart is continuous up to today.
    let last = byDay.get(days[0])!;
    for (let d = days[0]; d <= dayStart(nowMs); d += DAY) {
      last = byDay.get(d) ?? last;
      series.push({ t: d, ...last });
    }
  }
  return { series, totalAtMonthStart, earningsThisMonth, monthly };
}
