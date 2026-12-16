import type { Id } from "./_generated/dataModel";
import type { makeTest } from "./test.setup";

type T = ReturnType<typeof makeTest>;

/** Creates a verified user + Convex Auth session and returns an accessor authenticated as them. */
export async function signedInUser(
  t: T,
  fields: Partial<{
    email: string;
    role: "user" | "admin";
    kycStatus: "not_submitted" | "pending" | "approved" | "rejected";
    status: "active" | "suspended";
    twoFactorEnabled: boolean;
    emailVerified: boolean;
  }> = {},
) {
  const { userId, sessionId } = await t.run(async (ctx) => {
    const userId = await ctx.db.insert("users", {
      email: fields.email ?? "ada@example.com",
      firstName: "Ada",
      lastName: "Okafor",
      role: fields.role ?? "user",
      status: fields.status ?? "active",
      kycStatus: fields.kycStatus ?? "not_submitted",
      twoFactorEnabled: fields.twoFactorEnabled ?? false,
      emailVerificationTime: fields.emailVerified === false ? undefined : Date.now(),
      publicRef: "MV-100001",
      referralCode: "ADAREF1",
    });
    const sessionId = await ctx.db.insert("authSessions", { userId, expirationTime: Date.now() + 30 * 86_400_000 });
    return { userId, sessionId };
  });
  const as = t.withIdentity({ subject: `${userId}|${sessionId}`, issuer: "test", tokenIdentifier: `test|${userId}` });
  return { userId: userId as Id<"users">, sessionId: sessionId as Id<"authSessions">, as };
}
