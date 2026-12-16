import { internal } from "../_generated/api";
import type { Id } from "../_generated/dataModel";
import type { MutationCtx } from "../_generated/server";
import type { TemplateKey } from "../../emails/registry";

// docs/04-business-logic.md §13. Email categories: critical always sends; earnings/announcements respect emailPrefs.
export type EmailCategory = "critical" | "earnings" | "announcements";

export type NotifyInput = {
  kind: string;
  title: string;
  body: string;
  href?: string;
  /** Skip the in-app row (e.g. admin-only alerts or auth emails). */
  inApp?: boolean;
  email?: { template: TemplateKey; props: Record<string, unknown>; category: EmailCategory };
};

export async function notify(ctx: MutationCtx, userId: Id<"users">, input: NotifyInput): Promise<void> {
  if (input.inApp !== false) {
    await ctx.db.insert("notifications", {
      userId,
      kind: input.kind,
      title: input.title,
      body: input.body,
      href: input.href,
      createdAt: Date.now(),
    });
  }
  if (input.email === undefined) return;

  const user = await ctx.db.get("users", userId);
  if (user?.email === undefined) return;
  const prefs = user.emailPrefs ?? { earnings: true, announcements: true };
  if (input.email.category === "earnings" && !prefs.earnings) return;
  if (input.email.category === "announcements" && !prefs.announcements) return;

  await ctx.scheduler.runAfter(0, internal.emails.send.sendTemplate, {
    to: user.email,
    userId,
    template: input.email.template,
    props: { firstName: user.firstName ?? "", whenMs: Date.now(), ...input.email.props },
  });
}

/** Alert the admin notify address (settings.adminNotifyEmail). No in-app row. */
export async function notifyAdmins(
  ctx: MutationCtx,
  template: TemplateKey,
  props: Record<string, unknown>,
): Promise<void> {
  const settings = await ctx.db
    .query("settings")
    .withIndex("by_key", (q) => q.eq("key", "platform"))
    .unique();
  const to = settings?.adminNotifyEmail;
  if (!to) return;
  await ctx.scheduler.runAfter(0, internal.emails.send.sendTemplate, { to, template, props });
}
