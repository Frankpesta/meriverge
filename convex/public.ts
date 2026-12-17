import { v } from "convex/values";
import { internal } from "./_generated/api";
import { action, env, internalMutation, query } from "./_generated/server";
import { requirePublic } from "./lib/auth";
import { fail } from "./lib/errors";
import { notifyAdmins } from "./lib/notify";
import { enforceLimit } from "./lib/rateLimit";
import { getSettings } from "./lib/settings";
import { verifyTurnstile } from "./lib/turnstile";
import { normaliseEmail } from "./lib/users";

// docs/07 §1–2 + docs/04 §15: anonymous marketing-site data. Only values meant for the public are returned.

export const settings = query({
  args: {},
  returns: v.object({
    contact: v.object({ phone: v.string(), email: v.string(), whatsapp: v.string(), telegram: v.string(), address: v.string() }),
    company: v.object({ legalName: v.string(), rcNumber: v.string(), jurisdiction: v.string(), incorporatedOn: v.string(), regulator: v.string(), licenceNumber: v.string() }),
    referralBps: v.number(),
    showActivityFeed: v.boolean(),
  }),
  handler: async (ctx) => {
    requirePublic();
    const s = await getSettings(ctx);
    return { contact: s.contact, company: s.company, referralBps: s.referralBps, showActivityFeed: s.showActivityFeed };
  },
});

const mask = (hash: string | undefined) => (hash && hash.length > 10 ? `${hash.slice(0, 4)}…${hash.slice(-4)}` : "—");
const account = (publicRef: string | undefined) => `${(publicRef ?? "").replace(/\D/g, "").slice(0, 5) || "•••••"}•••`;
const round10 = (cents: number) => Math.round(cents / 1000) * 1000;

/** Latest 6 approved deposits / completed withdrawals, anonymised (docs/07 §2). Empty unless enabled in settings. */
export const activityFeed = query({
  args: {},
  returns: v.array(
    v.object({ id: v.string(), kind: v.union(v.literal("deposit"), v.literal("withdrawal")), coin: v.string(), account: v.string(), txId: v.string(), amountCents: v.number(), at: v.number() }),
  ),
  handler: async (ctx) => {
    requirePublic();
    if (!(await getSettings(ctx)).showActivityFeed) return [];
    const deps = await ctx.db.query("deposits").withIndex("by_status_time", (q) => q.eq("status", "deposited")).order("desc").take(6);
    const wds = await ctx.db.query("withdrawals").withIndex("by_status_time", (q) => q.eq("status", "completed")).order("desc").take(6);
    const rows = [];
    for (const d of deps) {
      const u = await ctx.db.get("users", d.userId);
      rows.push({ id: d._id as string, kind: "deposit" as const, coin: d.coin, account: account(u?.publicRef), txId: mask(d.txHash), amountCents: round10(d.creditedCents ?? d.claimedCents), at: d.reviewedAt ?? d.createdAt });
    }
    for (const w of wds) {
      const u = await ctx.db.get("users", w.userId);
      rows.push({ id: w._id as string, kind: "withdrawal" as const, coin: w.coin, account: account(u?.publicRef), txId: mask(w.payoutTxHash), amountCents: round10(w.netCents), at: w.processedAt ?? w.createdAt });
    }
    return rows.sort((a, b) => b.at - a.at).slice(0, 6);
  },
});

// ── Forms (Turnstile-checked actions → internal mutations) ───────────────────────────────────────────

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const vSubject = v.union(v.literal("account"), v.literal("deposits"), v.literal("withdrawals"), v.literal("plans"), v.literal("other"));
const SUBJECT_LABEL = { account: "Account & verification", deposits: "Deposits", withdrawals: "Withdrawals", plans: "Plans & EV spots", other: "Something else" } as const;

export const submitContact = action({
  args: { name: v.string(), email: v.string(), phone: v.optional(v.string()), subject: vSubject, message: v.string(), captchaToken: v.string() },
  returns: v.null(),
  handler: async (ctx, args) => {
    requirePublic();
    const name = args.name.trim();
    const email = normaliseEmail(args.email);
    const phone = args.phone?.trim() || undefined;
    const message = args.message.trim();
    if (name.length < 2 || name.length > 100) fail("VALIDATION", "Enter your full name.");
    if (!EMAIL_RE.test(email) || email.length > 200) fail("VALIDATION", "Enter a valid email address.");
    if (phone && !/^\+?[0-9 ()-]{6,20}$/.test(phone)) fail("VALIDATION", "Enter a valid phone number.");
    if (message.length < 10 || message.length > 5000) fail("VALIDATION", "Your message should be 10–5,000 characters.");
    await verifyTurnstile(env.TURNSTILE_SECRET_KEY, args.captchaToken, { expectedAction: "contact" });
    await ctx.runMutation(internal.public.insertContact, { name, email, phone, subject: SUBJECT_LABEL[args.subject], message });
    return null;
  },
});

export const insertContact = internalMutation({
  args: { name: v.string(), email: v.string(), phone: v.optional(v.string()), subject: v.string(), message: v.string() },
  returns: v.null(),
  handler: async (ctx, args) => {
    await enforceLimit(ctx, "contactForm", args.email);
    await enforceLimit(ctx, "contactGlobal", "all");
    const id = await ctx.db.insert("contactMessages", { ...args, handled: false, createdAt: Date.now() });
    await notifyAdmins(ctx, "admin.contact_new", {
      title: `Contact form: ${args.subject}`,
      intro: `${args.name} sent a message from the website.`,
      rows: [
        ["From", `${args.name} <${args.email}>`],
        ["Phone", args.phone ?? "—"],
        ["Subject", args.subject],
        ["Message", args.message.length > 600 ? `${args.message.slice(0, 597)}…` : args.message],
        ["Reference", id],
      ],
      path: "/admin",
      cta: "Open admin",
    });
    return null;
  },
});

export const subscribeNewsletter = action({
  args: { email: v.string(), captchaToken: v.string() },
  returns: v.null(),
  handler: async (ctx, args) => {
    requirePublic();
    const email = normaliseEmail(args.email);
    if (!EMAIL_RE.test(email) || email.length > 200) fail("VALIDATION", "Enter a valid email address.");
    await verifyTurnstile(env.TURNSTILE_SECRET_KEY, args.captchaToken, { expectedAction: "newsletter" });
    await ctx.runMutation(internal.public.insertSubscriber, { email });
    return null;
  },
});

/** Idempotent: an existing address is a silent success (no way to probe who is subscribed). */
export const insertSubscriber = internalMutation({
  args: { email: v.string() },
  returns: v.null(),
  handler: async (ctx, args) => {
    await enforceLimit(ctx, "newsletter", args.email);
    await enforceLimit(ctx, "newsletterGlobal", "all");
    const existing = await ctx.db.query("newsletterSubscribers").withIndex("by_email", (q) => q.eq("email", args.email)).unique();
    if (!existing) await ctx.db.insert("newsletterSubscribers", { email: args.email, createdAt: Date.now() });
    return null;
  },
});
