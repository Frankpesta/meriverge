import { v } from "convex/values";
import type { Doc, Id } from "../_generated/dataModel";
import { mutation, query, type MutationCtx, type QueryCtx } from "../_generated/server";
import { writeAudit } from "../lib/audit";
import { requireAdmin } from "../lib/auth";
import { fail } from "../lib/errors";
import { displayName } from "../lib/labels";
import { COSMETIC_FIELDS, planTerms, slugify, VERSIONED_FIELDS } from "../lib/plans";
import { validatePlanTerms } from "../lib/schedule";
import { vPayoutFrequency, vPlanStatus, vRatePeriod, vService, vTermUnit } from "../lib/validators";

// docs/04 §8, docs/06 §12. Plans are versioned: a change to any term inserts a new row (version+1) and the
// previous row stops being latest; investments keep the exact planId + a terms snapshot they were bought on.

const planFields = {
  service: vService,
  tier: v.string(),
  name: v.string(),
  description: v.optional(v.string()),
  rateBps: v.number(),
  ratePeriod: vRatePeriod,
  termValue: v.number(),
  termUnit: vTermUnit,
  minCents: v.number(),
  maxCents: v.number(),
  payoutFrequency: vPayoutFrequency,
  isPopular: v.boolean(),
  allowAutoReinvest: v.boolean(),
};

const vPlanRow = v.object({
  id: v.id("plans"),
  familyId: v.string(),
  version: v.number(),
  ...planFields,
  status: vPlanStatus,
  sortOrder: v.number(),
  createdAt: v.number(),
  activeInvestments: v.number(),
});

async function activeCount(ctx: QueryCtx, familyId: string): Promise<number> {
  return (await ctx.db.query("investments").withIndex("by_plan", (q) => q.eq("planFamilyId", familyId).eq("status", "active")).take(10_000)).length;
}

async function row(ctx: QueryCtx, p: Doc<"plans">) {
  return {
    id: p._id,
    familyId: p.familyId,
    version: p.version,
    service: p.service,
    tier: p.tier,
    name: p.name,
    description: p.description,
    rateBps: p.rateBps,
    ratePeriod: p.ratePeriod,
    termValue: p.termValue,
    termUnit: p.termUnit,
    minCents: p.minCents,
    maxCents: p.maxCents,
    payoutFrequency: p.payoutFrequency,
    isPopular: p.isPopular,
    allowAutoReinvest: p.allowAutoReinvest,
    status: p.status,
    sortOrder: p.sortOrder,
    createdAt: p.createdAt,
    activeInvestments: await activeCount(ctx, p.familyId),
  };
}

export async function latestOfFamily(ctx: QueryCtx, familyId: string): Promise<Doc<"plans"> | null> {
  return await ctx.db
    .query("plans")
    .withIndex("by_family_version", (q) => q.eq("familyId", familyId))
    .order("desc")
    .first();
}

/** All plan families (latest version), sorted by service then sortOrder. */
export const list = query({
  args: {},
  returns: v.array(vPlanRow),
  handler: async (ctx) => {
    await requireAdmin(ctx);
    const latest = [];
    for (const status of ["active", "hidden", "retired"] as const) {
      latest.push(...(await ctx.db.query("plans").withIndex("by_latest_status", (q) => q.eq("isLatest", true).eq("status", status)).take(500)));
    }
    latest.sort((a, b) => a.service.localeCompare(b.service) || a.sortOrder - b.sortOrder);
    return await Promise.all(latest.map((p) => row(ctx, p)));
  },
});

export const get = query({
  args: { planId: v.id("plans") },
  returns: v.union(
    v.null(),
    v.object({
      plan: vPlanRow,
      versions: v.array(
        v.object({
          id: v.id("plans"),
          version: v.number(),
          createdAt: v.number(),
          createdBy: v.string(),
          changes: v.array(v.object({ field: v.string(), from: v.string(), to: v.string() })),
        }),
      ),
    }),
  ),
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    const any = await ctx.db.get("plans", args.planId);
    if (any === null) return null;
    const latest = (await latestOfFamily(ctx, any.familyId))!;
    const all = await ctx.db.query("plans").withIndex("by_family_version", (q) => q.eq("familyId", any.familyId)).take(200);
    const versions = [];
    for (let i = 0; i < all.length; i++) {
      const cur = all[i];
      const prev = i > 0 ? all[i - 1] : null;
      const author = await ctx.db.get("users", cur.createdBy);
      versions.push({
        id: cur._id,
        version: cur.version,
        createdAt: cur.createdAt,
        createdBy: author ? displayName(author) : "Unknown",
        changes: prev
          ? VERSIONED_FIELDS.filter((f) => prev[f] !== cur[f]).map((f) => ({ field: f, from: String(prev[f]), to: String(cur[f]) }))
          : [{ field: "created", from: "", to: `v1` }],
      });
    }
    return { plan: await row(ctx, latest), versions: versions.reverse() };
  },
});

type PlanInput = {
  service: Doc<"plans">["service"];
  tier: string;
  name: string;
  description?: string;
  rateBps: number;
  ratePeriod: Doc<"plans">["ratePeriod"];
  termValue: number;
  termUnit: Doc<"plans">["termUnit"];
  minCents: number;
  maxCents: number;
  payoutFrequency: Doc<"plans">["payoutFrequency"];
  isPopular: boolean;
  allowAutoReinvest: boolean;
};

function clean(input: PlanInput): PlanInput {
  const tier = input.tier.trim();
  const name = input.name.trim();
  const description = input.description?.trim() || undefined;
  if (!tier || tier.length > 30) fail("VALIDATION", "Tier label is required (up to 30 characters).");
  if (!name || name.length > 60) fail("VALIDATION", "Plan name is required (up to 60 characters).");
  if (description && description.length > 400) fail("VALIDATION", "Keep the description under 400 characters.");
  const problems = validatePlanTerms({ ...planTerms(input), minCents: input.minCents, maxCents: input.maxCents });
  if (problems.length) fail("VALIDATION", problems.join(" "));
  return { ...input, tier, name, description };
}

async function uniqueSlug(ctx: MutationCtx, name: string, familyId: string): Promise<string> {
  const base = slugify(name);
  for (let n = 0; n < 50; n++) {
    const slug = n === 0 ? base : `${base}-${n + 1}`;
    const clash = await ctx.db.query("plans").withIndex("by_slug", (q) => q.eq("slug", slug)).first();
    if (clash === null || clash.familyId === familyId) return slug;
  }
  return `${base}-${familyId.slice(0, 6)}`;
}

export const create = mutation({
  args: { ...planFields, status: v.union(v.literal("active"), v.literal("hidden")) },
  returns: v.id("plans"),
  handler: async (ctx, args) => {
    const admin = await requireAdmin(ctx);
    const { status, ...input } = args;
    const data = clean(input);
    const familyId = crypto.randomUUID();
    const now = Date.now();
    const id = await ctx.db.insert("plans", {
      ...data,
      familyId,
      version: 1,
      isLatest: true,
      slug: await uniqueSlug(ctx, data.name, familyId),
      status,
      sortOrder: now,
      createdBy: admin._id,
      createdAt: now,
    });
    await writeAudit(ctx, { actorId: admin._id, actorRole: "admin", action: "plan.create", targetTable: "plans", targetId: id, after: { ...data, status } });
    return id;
  },
});

/** Returns the latest version id (new one if a term changed). */
export const update = mutation({
  args: { planId: v.id("plans"), ...planFields },
  returns: v.object({ planId: v.id("plans"), version: v.number(), newVersion: v.boolean() }),
  handler: async (ctx, { planId, ...input }) => {
    const admin = await requireAdmin(ctx);
    const any = await ctx.db.get("plans", planId);
    if (any === null) fail("NOT_FOUND", "Plan not found.");
    const latest = (await latestOfFamily(ctx, any.familyId))!;
    if (latest.status === "retired") fail("INVALID_STATE", "Retired plans can't be edited.");
    const data = clean(input);

    const changed = VERSIONED_FIELDS.filter((f) => latest[f] !== data[f]);
    const cosmetic = COSMETIC_FIELDS.filter((f) => f !== "sortOrder" && latest[f] !== data[f]);
    if (changed.length === 0) {
      if (cosmetic.length) {
        await ctx.db.patch("plans", latest._id, { description: data.description, isPopular: data.isPopular });
        await writeAudit(ctx, {
          actorId: admin._id,
          actorRole: "admin",
          action: "plan.update",
          targetTable: "plans",
          targetId: latest._id,
          before: { description: latest.description, isPopular: latest.isPopular },
          after: { description: data.description, isPopular: data.isPopular },
        });
      }
      return { planId: latest._id, version: latest.version, newVersion: false };
    }

    const now = Date.now();
    await ctx.db.patch("plans", latest._id, { isLatest: false });
    const id = await ctx.db.insert("plans", {
      ...data,
      familyId: latest.familyId,
      version: latest.version + 1,
      isLatest: true,
      slug: await uniqueSlug(ctx, data.name, latest.familyId),
      status: latest.status,
      sortOrder: latest.sortOrder,
      createdBy: admin._id,
      createdAt: now,
    });
    await writeAudit(ctx, {
      actorId: admin._id,
      actorRole: "admin",
      action: "plan.update",
      targetTable: "plans",
      targetId: id,
      before: Object.fromEntries(changed.map((f) => [f, latest[f]])),
      after: Object.fromEntries(changed.map((f) => [f, data[f]])),
      meta: { familyId: latest.familyId, fromVersion: latest.version, toVersion: latest.version + 1 },
    });
    return { planId: id, version: latest.version + 1, newVersion: true };
  },
});

export const setStatus = mutation({
  args: { planId: v.id("plans"), status: vPlanStatus },
  returns: v.null(),
  handler: async (ctx, args) => {
    const admin = await requireAdmin(ctx);
    const any = await ctx.db.get("plans", args.planId);
    if (any === null) fail("NOT_FOUND", "Plan not found.");
    const latest = (await latestOfFamily(ctx, any.familyId))!;
    if (latest.status === args.status) return null;
    if (latest.status === "retired") fail("INVALID_STATE", "Retired plans can't be reactivated. Create a new plan instead.");
    await ctx.db.patch("plans", latest._id, { status: args.status });
    const action = args.status === "retired" ? "plan.retire" : args.status === "hidden" ? "plan.hide" : "plan.show";
    await writeAudit(ctx, { actorId: admin._id, actorRole: "admin", action, targetTable: "plans", targetId: latest._id, before: { status: latest.status }, after: { status: args.status } });
    return null;
  },
});

/** Move a plan up/down within its service (cosmetic; patches the latest rows' sortOrder). */
export const move = mutation({
  args: { planId: v.id("plans"), direction: v.union(v.literal("up"), v.literal("down")) },
  returns: v.null(),
  handler: async (ctx, args) => {
    const admin = await requireAdmin(ctx);
    const any = await ctx.db.get("plans", args.planId);
    if (any === null) fail("NOT_FOUND", "Plan not found.");
    const latest = (await latestOfFamily(ctx, any.familyId))!;
    const siblings: Doc<"plans">[] = [];
    for (const status of ["active", "hidden", "retired"] as const) {
      siblings.push(
        ...(await ctx.db
          .query("plans")
          .withIndex("by_latest_status", (q) => q.eq("isLatest", true).eq("status", status).eq("service", latest.service))
          .take(200)),
      );
    }
    siblings.sort((a, b) => a.sortOrder - b.sortOrder);
    const i = siblings.findIndex((p) => p._id === latest._id);
    const j = args.direction === "up" ? i - 1 : i + 1;
    if (i < 0 || j < 0 || j >= siblings.length) return null;
    const other = siblings[j];
    // Swap; if equal (legacy), separate them.
    const a = latest.sortOrder === other.sortOrder ? other.sortOrder + (args.direction === "up" ? -1 : 1) : other.sortOrder;
    await ctx.db.patch("plans", latest._id, { sortOrder: a });
    await ctx.db.patch("plans", other._id, { sortOrder: latest.sortOrder });
    await writeAudit(ctx, { actorId: admin._id, actorRole: "admin", action: "plan.reorder", targetTable: "plans", targetId: latest._id, meta: { direction: args.direction } });
    return null;
  },
});

export type PlanId = Id<"plans">;
