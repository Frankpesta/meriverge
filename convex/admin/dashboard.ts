import { v } from "convex/values";
import type { Id } from "../_generated/dataModel";
import { internal } from "../_generated/api";
import { internalMutation, query, type QueryCtx } from "../_generated/server";
import { requireAdmin } from "../lib/auth";
import { displayName } from "../lib/labels";
import { DAY, dayStart } from "../lib/portfolio";
import { vService } from "../lib/validators";

// docs/04 §16 + docs/06 §1 (AdminOverview.dc.html). Platform totals come from `platformTotals` (recomputed hourly
// from balances) plus ledger deltas since then (D50); daily series come from `dailySnapshots`, or are computed live
// for today and any day not snapshotted yet.

const BOUND = 20_000;
const isoDay = (ms: number) => new Date(ms).toISOString().slice(0, 10);

async function sumType(ctx: QueryCtx, type: "deposit" | "withdrawal_complete" | "earning", from: number, to: number) {
  const rows = await ctx.db
    .query("ledgerEntries")
    .withIndex("by_type_time", (q) => q.eq("type", type).gte("createdAt", from).lt("createdAt", to))
    .take(BOUND);
  if (type === "deposit") return rows.reduce((s, e) => s + e.dAvailable, 0);
  if (type === "withdrawal_complete") return rows.reduce((s, e) => s - e.dPendingWithdrawal, 0);
  return rows.reduce((s, e) => s + e.dEarnings, 0);
}

/** One UTC day [d0, d0 + DAY): sign-ups, KYC approvals, money in, money out, earnings. */
async function dayStats(ctx: QueryCtx, d0: number) {
  const d1 = d0 + DAY;
  const newUsers = (await ctx.db.query("users").withIndex("by_creation_time", (q) => q.gte("_creationTime", d0).lt("_creationTime", d1)).take(BOUND)).filter(
    (u) => u.role !== "admin",
  ).length;
  const kycApproved = (await ctx.db.query("users").withIndex("by_kycApprovedAt", (q) => q.gte("kycApprovedAt", d0).lt("kycApprovedAt", d1)).take(BOUND)).length;
  return {
    newUsers,
    kycApproved,
    depositsCents: await sumType(ctx, "deposit", d0, d1),
    withdrawalsCents: await sumType(ctx, "withdrawal_complete", d0, d1),
    earningsCents: await sumType(ctx, "earning", d0, d1),
  };
}

/** Totals right now = last recomputation + everything posted since (exact; bounded at 20,000 entries). */
async function liveTotals(ctx: QueryCtx) {
  const row = await ctx.db.query("platformTotals").withIndex("by_key", (q) => q.eq("key", "platform")).unique();
  const asOf = row?.asOf ?? 0;
  const since = await ctx.db.query("ledgerEntries").withIndex("by_time", (q) => q.gt("createdAt", asOf)).take(BOUND);
  const newUsers = await ctx.db.query("users").withIndex("by_creation_time", (q) => q.gt("_creationTime", asOf)).take(BOUND);
  let deposited = 0;
  let withdrawn = 0;
  let earnings = 0;
  let aum = 0;
  for (const e of since) {
    if (e.type === "deposit") deposited += e.dAvailable;
    if (e.type === "withdrawal_complete") withdrawn -= e.dPendingWithdrawal;
    if (e.type === "earning") earnings += e.dEarnings;
    aum += e.dInvested;
  }
  return {
    users: (row?.users ?? 0) + newUsers.filter((u) => u.role !== "admin").length,
    depositedCents: (row?.depositedCents ?? 0) + deposited,
    withdrawnCents: (row?.withdrawnCents ?? 0) + withdrawn,
    earningsCents: (row?.earningsCents ?? 0) + earnings,
    aumCents: (row?.aumCents ?? 0) + aum,
    capped: since.length === BOUND,
  };
}

export const overview = query({
  args: { now: v.number(), rangeDays: v.union(v.literal(14), v.literal(30), v.literal(90)) },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    const now = args.now;
    const today = dayStart(now);
    const d = new Date(now);
    const monthStart = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1);

    // Queues
    const kyc = await ctx.db.query("kycSubmissions").withIndex("by_status_time", (q) => q.eq("status", "pending")).take(500);
    const deps = await ctx.db.query("deposits").withIndex("by_status_time", (q) => q.eq("status", "pending")).take(500);
    const wds = await ctx.db.query("withdrawals").withIndex("by_status_time", (q) => q.eq("status", "pending")).take(500);
    const tickets = await ctx.db.query("tickets").withIndex("by_status", (q) => q.eq("status", "open")).take(500);
    const queues = {
      kyc: { count: kyc.length, oldestAt: kyc[0]?.submittedAt ?? null },
      deposits: { count: deps.length, totalCents: deps.reduce((s, x) => s + x.claimedCents, 0) },
      withdrawals: { count: wds.length, totalCents: wds.reduce((s, x) => s + x.netCents, 0) },
      tickets: { count: tickets.length, waitingOver2h: tickets.filter((t) => t.unreadForAdmin && t.lastMessageAt < now - 2 * 3_600_000).length },
    };

    // KPIs
    const totals = await liveTotals(ctx);
    const usersThisWeek = (await ctx.db.query("users").withIndex("by_creation_time", (q) => q.gte("_creationTime", now - 7 * DAY)).take(BOUND)).filter((u) => u.role !== "admin").length;
    const kpis = {
      ...totals,
      usersThisWeek,
      depositedThisMonthCents: await sumType(ctx, "deposit", monthStart, now + 1),
      withdrawnThisMonthCents: await sumType(ctx, "withdrawal_complete", monthStart, now + 1),
      earningsThisMonthCents: await sumType(ctx, "earning", monthStart, now + 1),
    };

    // Daily series
    const firstDay = today - (args.rangeDays - 1) * DAY;
    const snaps = await ctx.db.query("dailySnapshots").withIndex("by_day", (q) => q.gte("day", isoDay(firstDay))).take(400);
    const byDay = new Map(snaps.map((s) => [s.day, s]));
    const series = [];
    for (let t = firstDay; t <= today; t += DAY) {
      const snap = t < today ? byDay.get(isoDay(t)) : undefined;
      const s = snap ?? (await dayStats(ctx, t));
      series.push({ t, newUsers: s.newUsers, kycApproved: s.kycApproved, depositsCents: s.depositsCents, withdrawalsCents: s.withdrawalsCents });
    }

    // Invested by service (active principal)
    const active = await ctx.db.query("investments").withIndex("by_status_end", (q) => q.eq("status", "active")).take(BOUND);
    const byService = new Map<string, number>();
    for (const i of active) byService.set(i.terms.service, (byService.get(i.terms.service) ?? 0) + i.principalCents);

    // Waiting for action — oldest 10 across queues
    const userName = async (id: Id<"users">) => {
      const u = await ctx.db.get("users", id);
      return u ? displayName(u) : "Unknown";
    };
    const waiting = [
      ...(await Promise.all(kyc.slice(0, 10).map(async (k) => ({ kind: "kyc" as const, title: `KYC · ${await userName(k.userId)}`, subtitle: "Identity + address documents", amountCents: null, at: k.submittedAt, href: `/admin/kyc/${k._id}` })))),
      ...(await Promise.all(deps.slice(0, 10).map(async (x) => ({ kind: "deposit" as const, title: `Deposit · ${await userName(x.userId)}`, subtitle: `${x.coin} ${x.network} · ${x.ref}`, amountCents: x.claimedCents, at: x.createdAt, href: `/admin/deposits/${x._id}` })))),
      ...(await Promise.all(wds.slice(0, 10).map(async (x) => ({ kind: "withdrawal" as const, title: `Withdrawal · ${await userName(x.userId)}`, subtitle: `${x.coin} ${x.network} · ${x.ref}`, amountCents: x.amountCents, at: x.createdAt, href: `/admin/withdrawals/${x._id}` })))),
      ...tickets
        .filter((t) => t.unreadForAdmin)
        .slice(0, 10)
        .map((t) => ({ kind: "ticket" as const, title: `Ticket #T-${t.number}`, subtitle: t.subject, amountCents: null, at: t.lastMessageAt, href: `/admin/support/${t._id}` })),
    ]
      .sort((a, b) => a.at - b.at)
      .slice(0, 10);

    return {
      queues,
      kpis,
      series,
      investedByService: [...byService.entries()].map(([service, cents]) => ({ service: service as typeof vService.type, cents })),
      waiting,
    };
  },
});

// ── Crons ─────────────────────────────────────────────────────────────────────────────────────────

/** Writes one day's snapshot (idempotent: replaces an existing row for that day). `day` is the UTC day start. */
export const snapshotDay = internalMutation({
  args: { dayStartMs: v.number() },
  returns: v.null(),
  handler: async (ctx, args) => {
    const s = await dayStats(ctx, args.dayStartMs);
    // AUM at the end of that day = today's AUM minus every invested change since then.
    const totals = await liveTotals(ctx);
    const after = await ctx.db.query("ledgerEntries").withIndex("by_time", (q) => q.gte("createdAt", args.dayStartMs + DAY)).take(BOUND);
    const aumCents = totals.aumCents - after.reduce((sum, e) => sum + e.dInvested, 0);
    const day = isoDay(args.dayStartMs);
    const existing = await ctx.db.query("dailySnapshots").withIndex("by_day", (q) => q.eq("day", day)).unique();
    const row = { day, ...s, aumCents };
    if (existing) await ctx.db.replace("dailySnapshots", existing._id, row);
    else await ctx.db.insert("dailySnapshots", row);
    return null;
  },
});

/** Daily: snapshot yesterday and fill any missing day in the last 90 (first run back-fills). */
export const snapshotDays = internalMutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    const today = dayStart(Date.now());
    const first = today - 90 * DAY;
    const have = new Set((await ctx.db.query("dailySnapshots").withIndex("by_day", (q) => q.gte("day", isoDay(first))).take(200)).map((s) => s.day));
    let delay = 0;
    for (let t = first; t < today; t += DAY) {
      if (t === today - DAY || !have.has(isoDay(t))) {
        await ctx.scheduler.runAfter(delay, internal.admin.dashboard.snapshotDay, { dayStartMs: t });
        delay += 200;
      }
    }
    return null;
  },
});

/** Hourly: recompute platform totals from every balance row (D50). */
export const refreshTotals = internalMutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    const asOf = Date.now();
    let depositedCents = 0;
    let withdrawnCents = 0;
    let earningsCents = 0;
    let aumCents = 0;
    for await (const b of ctx.db.query("balances")) {
      depositedCents += b.lifetimeDepositedCents;
      withdrawnCents += b.lifetimeWithdrawnCents;
      earningsCents += b.lifetimeEarningsCents;
      aumCents += b.investedCents;
    }
    let users = 0;
    for await (const u of ctx.db.query("users")) if (u.role !== "admin") users += 1;
    const row = { key: "platform" as const, asOf, users, depositedCents, withdrawnCents, earningsCents, aumCents };
    const existing = await ctx.db.query("platformTotals").withIndex("by_key", (q) => q.eq("key", "platform")).unique();
    if (existing) await ctx.db.replace("platformTotals", existing._id, row);
    else await ctx.db.insert("platformTotals", row);
    return null;
  },
});
