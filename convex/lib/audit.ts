import type { Id } from "../_generated/dataModel";
import type { MutationCtx } from "../_generated/server";

// Rule 3: every admin write is audited. The auditLogs table has NO public query — ever.

export type AuditInput = {
  actorId?: Id<"users">;
  actorRole: "admin" | "user" | "system";
  action: string;
  targetTable?: string;
  targetId?: string;
  subjectUserId?: Id<"users">;
  reason?: string;
  before?: unknown;
  after?: unknown;
  meta?: unknown;
};

export async function writeAudit(ctx: MutationCtx, input: AuditInput): Promise<void> {
  await ctx.db.insert("auditLogs", { ...input, createdAt: Date.now() });
}
