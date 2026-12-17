import { v } from "convex/values";
import { query } from "./_generated/server";
import { shapeInvestment } from "./investments";
import { requireApprovedUser } from "./lib/auth";
import { buildFeed } from "./lib/feed";
import { getBalanceRow } from "./lib/ledger";
import { getSettings } from "./lib/settings";
import { vService } from "./lib/validators";

// docs/05 §2 dashboard.home. Series are rebuilt from ledger `after` snapshots (one point per UTC day).
const DAY = 86_400_000;
const dayStart = (ms: number) => Math.floor(ms / DAY) * DAY;

export const home = query({
  args: { now: v.number() },
  returns: v.object({
    firstName: v.string(),
    balances: v.object({
      totalCents: v.number(),
      availableCents: v.number(),
      earningsCents: v.number(),
      withdrawableCents: v.number(),
      investedCents: v.number(),
      pendingWithdrawalCents: v.number(),
      lifetimeEarningsCents: v.number(),
      earningsThisMonthCents: v.number(),
      totalChangePct: v.union(v.number(), v.null()),
      activePlans: v.number(),
    }),
    series: v.array(v.object({ t: v.number(), total: v.number(), invested: v.number(), available: v.number(), earned: v.number() })),
    allocation: v.array(v.object({ service: vService, cents: v.number() })),
    monthlyEarnings: v.array(v.object({ month: v.number(), cents: v.number() })),
    investments: v.array(
      v.object({
        id: v.id("investments"),
        name: v.string(),
        service: vService,
        payoutFrequency: v.string(),
        principalCents: v.number(),
        paidEarningsCents: v.number(),
        startAt: v.number(),
        endAt: v.number(),
        autoReinvest: v.boolean(),
      }),
    ),
    recent: v.array(v.object({ id: v.string(), ref: v.string(), title: v.string(), subtitle: v.string(), status: v.string(), amountCents: v.number(), createdAt: v.number(), href: v.string(), category: v.string() })),
    referral: v.object({ code: v.string(), percentBps: v.number() }),
  }),
  handler: async (ctx, args) => {
    const user = await requireApprovedUser(ctx);
    const b = await getBalanceRow(ctx, user._id);
    const total = b ? b.availableCents + b.earningsCents + b.investedCents + b.pendingWithdrawalCents : 0;

    // Daily series from the ledger (bounded: last 5,000 entries).
    const entries = await ctx.db.query("ledgerEntries").withIndex("by_user_time", (q) => q.eq("userId", user._id)).order("desc").take(5000);
    entries.reverse();
    const byDay = new Map<number, { total: number; invested: number; available: number; earned: number }>();
    let earned = 0;
    const now = new Date(args.now);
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
    const series: Array<{ t: number; total: number; invested: number; available: number; earned: number }> = [];
    if (days.length) {
      // Start at zero the day before the first activity (the balance really was $0 then), so even a
      // brand-new account draws a line rather than a single invisible point.
      series.push({ t: days[0] - DAY, total: 0, invested: 0, available: 0, earned: 0 });
      // Fill gaps so the chart is continuous up to today.
      let last = byDay.get(days[0])!;
      for (let d = days[0]; d <= dayStart(args.now); d += DAY) {
        last = byDay.get(d) ?? last;
        series.push({ t: d, ...last });
      }
    }

    const active = await ctx.db.query("investments").withIndex("by_user_status", (q) => q.eq("userId", user._id).eq("status", "active")).take(500);
    const alloc = new Map<string, number>();
    for (const i of active) alloc.set(i.terms.service, (alloc.get(i.terms.service) ?? 0) + i.principalCents);
    const top = active.sort((a, b) => a.endAt - b.endAt).slice(0, 4);

    const settings = await getSettings(ctx);
    const recent = (await buildFeed(ctx, user._id, 0, 40)).slice(0, 5);
    return {
      firstName: user.firstName ?? "",
      balances: {
        totalCents: total,
        availableCents: b?.availableCents ?? 0,
        earningsCents: b?.earningsCents ?? 0,
        withdrawableCents: (b?.availableCents ?? 0) + (b?.earningsCents ?? 0),
        investedCents: b?.investedCents ?? 0,
        pendingWithdrawalCents: b?.pendingWithdrawalCents ?? 0,
        lifetimeEarningsCents: b?.lifetimeEarningsCents ?? 0,
        earningsThisMonthCents: earningsThisMonth,
        totalChangePct: totalAtMonthStart && totalAtMonthStart > 0 ? ((total - totalAtMonthStart) / totalAtMonthStart) * 100 : null,
        activePlans: active.length,
      },
      series,
      allocation: [...alloc.entries()].map(([service, cents]) => ({ service: service as (typeof active)[number]["terms"]["service"], cents })),
      monthlyEarnings: monthly,
      investments: await Promise.all(
        top.map(async (i) => {
          const s = await shapeInvestment(ctx, i);
          return {
            id: s.id,
            name: s.terms.name,
            service: s.terms.service,
            payoutFrequency: s.terms.payoutFrequency,
            principalCents: s.principalCents,
            paidEarningsCents: s.paidEarningsCents,
            startAt: s.startAt,
            endAt: s.endAt,
            autoReinvest: s.autoReinvest,
          };
        }),
      ),
      recent: recent.map((r) => ({ id: r.id, ref: r.ref, title: r.title, subtitle: r.subtitle, status: r.status, amountCents: r.amountCents, createdAt: r.createdAt, href: r.href, category: r.category })),
      referral: { code: user.referralCode ?? "", percentBps: settings.referralBps },
    };
  },
});
