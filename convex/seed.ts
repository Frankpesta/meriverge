import { createAccount } from "@convex-dev/auth/server";
import { ConvexError, v } from "convex/values";
import { internal } from "./_generated/api";
import type { DataModel, Id } from "./_generated/dataModel";
import { internalAction, internalMutation, internalQuery } from "./_generated/server";
import { writeAudit } from "./lib/audit";
import { passwordProblem } from "./lib/password";
import { normaliseEmail } from "./lib/users";

// Owner-run seeding (internal only — run with `npx convex run seed:createAdmin '{…}'`, never from the app).
// Credentials are passed as arguments and never stored in the repository.

export const userByEmail = internalQuery({
  args: { email: v.string() },
  returns: v.union(v.null(), v.object({ id: v.id("users"), role: v.optional(v.string()) })),
  handler: async (ctx, args) => {
    const u = await ctx.db.query("users").withIndex("email", (q) => q.eq("email", args.email)).unique();
    return u ? { id: u._id, role: u.role } : null;
  },
});

/** Creates a verified admin with a password (hashed by Convex Auth exactly like sign-up). 2FA setup is still required on first visit to /admin. */
export const createAdmin = internalAction({
  args: { email: v.string(), password: v.string(), firstName: v.string(), lastName: v.string() },
  returns: v.object({ userId: v.id("users"), created: v.boolean() }),
  handler: async (ctx, args): Promise<{ userId: Id<"users">; created: boolean }> => {
    const email = normaliseEmail(args.email);
    const problem = passwordProblem(args.password);
    if (problem) throw new ConvexError({ code: "VALIDATION", message: problem });
    const existing: { id: Id<"users">; role?: string } | null = await ctx.runQuery(internal.seed.userByEmail, { email });
    if (existing) {
      // Never overwrite an existing account's password from a seed script.
      await ctx.runMutation(internal.seed.makeVerifiedAdmin, { email });
      return { userId: existing.id, created: false };
    }
    await createAccount<DataModel>(ctx, {
      provider: "password",
      account: { id: email, secret: args.password },
      profile: { email, firstName: args.firstName, lastName: args.lastName, name: `${args.firstName} ${args.lastName}`.trim() },
    });
    const userId: Id<"users"> = await ctx.runMutation(internal.seed.makeVerifiedAdmin, { email });
    return { userId, created: true };
  },
});

export const makeVerifiedAdmin = internalMutation({
  args: { email: v.string() },
  returns: v.id("users"),
  handler: async (ctx, args) => {
    const u = await ctx.db.query("users").withIndex("email", (q) => q.eq("email", args.email)).unique();
    if (u === null) throw new ConvexError({ code: "NOT_FOUND", message: "User not found." });
    const b = await ctx.db.query("balances").withIndex("by_user", (q) => q.eq("userId", u._id)).unique();
    if (b && b.availableCents + b.earningsCents + b.investedCents + b.pendingWithdrawalCents > 0) {
      throw new ConvexError({ code: "INVALID_STATE", message: "This account holds funds and can't become an admin." });
    }
    if (b) await ctx.db.delete("balances", b._id); // admins hold no balances (D51)
    const before = { role: u.role ?? "user", verified: u.emailVerificationTime !== undefined };
    await ctx.db.patch("users", u._id, { role: "admin", emailVerificationTime: u.emailVerificationTime ?? Date.now(), status: "active" });
    // Convex Auth's Password provider checks its own account record before letting a password sign-in through.
    const account = await ctx.db
      .query("authAccounts")
      .withIndex("providerAndAccountId", (q) => q.eq("provider", "password").eq("providerAccountId", args.email))
      .unique();
    if (account && account.emailVerified !== args.email) await ctx.db.patch("authAccounts", account._id, { emailVerified: args.email });
    await writeAudit(ctx, {
      actorRole: "system",
      action: "user.promote_admin",
      targetTable: "users",
      targetId: u._id,
      subjectUserId: u._id,
      reason: "Seeded by the owner (seed:createAdmin)",
      before,
      after: { role: "admin", verified: true },
    });
    return u._id;
  },
});
