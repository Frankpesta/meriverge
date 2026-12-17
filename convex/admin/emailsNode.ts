"use node";

import { render } from "@react-email/render";
import { v } from "convex/values";
import { Resend } from "resend";
import { templates } from "../../emails/registry";
import type { EmailBrand } from "../../emails/components/theme";
import { internal } from "../_generated/api";
import type { Id } from "../_generated/dataModel";
import { action, env, internalAction, type ActionCtx } from "../_generated/server";
import { fail } from "../lib/errors";
import { oneClickUnsubscribeUrl, signUnsub, unsubscribeUrl } from "../lib/unsub";
import { vCampaignAudience } from "../lib/validators";

// docs/04 §14 + docs/09 §4–5: render once per recipient (merge fields), send ≤ 100 per Resend batch, 1 s apart.
type Content = { subject: string; preheader?: string; bodyJson: unknown; ctaLabel?: string; ctaUrl?: string };
type Merge = { firstName: string; lastName: string; email: string };

async function brand(ctx: ActionCtx): Promise<EmailBrand> {
  const s = await ctx.runQuery(internal.emails.data.brandSettings, {});
  return { siteUrl: env.SITE_URL.replace(/\/$/, ""), ...s };
}

async function renderOne(b: EmailBrand, key: "admin.direct" | "admin.campaign", c: Content, merge: Merge, unsub?: string) {
  const entry = templates[key];
  const props = { ...c, merge, unsubscribeUrl: unsub };
  const element = entry.render(b, props);
  const [html, text] = await Promise.all([render(element), render(element, { plainText: true })]);
  return { subject: entry.subject(props).replace(/[\r\n]+/g, " "), html, text };
}

/** Access control for these public actions: the internal query runs requireAdmin with the caller's identity. */
async function requireAdminActor(ctx: ActionCtx) {
  return await ctx.runQuery(internal.admin.emails.actor, {});
}

const vContent = {
  subject: v.string(),
  preheader: v.optional(v.string()),
  bodyJson: v.any(),
  ctaLabel: v.optional(v.string()),
  ctaUrl: v.optional(v.string()),
};

/** Composer preview: real layout, sample merge data (the acting admin's own name). Sandboxed iframe on the client. */
export const renderPreview = action({
  args: { ...vContent, audience: vCampaignAudience },
  returns: v.object({ subject: v.string(), html: v.string() }),
  handler: async (ctx, args) => {
    const me = await requireAdminActor(ctx);
    const broadcast = args.audience.kind !== "user";
    const out = await renderOne(
      await brand(ctx),
      broadcast ? "admin.campaign" : "admin.direct",
      args,
      { firstName: me.firstName || "Ada", lastName: me.lastName || "Okafor", email: me.email },
      broadcast ? `${env.SITE_URL.replace(/\/$/, "")}/unsubscribe?u=preview&t=preview` : undefined,
    );
    return { subject: out.subject, html: out.html };
  },
});

/** Sends the saved email to the acting admin only. Audited. */
export const sendTest = action({
  args: { campaignId: v.id("emailCampaigns") },
  returns: v.null(),
  handler: async (ctx, args) => {
    const me = await requireAdminActor(ctx);
    const page = await ctx.runQuery(internal.admin.emails.campaignPage, { campaignId: args.campaignId, cursor: null });
    if (page === null) fail("NOT_FOUND", "Email not found.");
    const c = page.campaign;
    const key = c.broadcast ? "admin.campaign" : "admin.direct";
    const out = await renderOne(await brand(ctx), key, c, { firstName: me.firstName, lastName: me.lastName, email: me.email });
    const apiKey = env.RESEND_API_KEY ?? env.AUTH_RESEND_KEY;
    if (!apiKey) fail("VALIDATION", "Email sending isn't configured yet (RESEND_API_KEY).");
    const { error } = await new Resend(apiKey).emails.send({
      from: env.EMAIL_FROM,
      replyTo: env.EMAIL_REPLY_TO,
      to: me.email,
      subject: `[Test] ${out.subject}`,
      html: out.html,
      text: out.text,
    });
    if (error) fail("VALIDATION", `Resend rejected the test: ${error.message}`);
    await ctx.runMutation(internal.admin.emails.auditTest, { adminId: me.id, campaignId: args.campaignId });
    return null;
  },
});

export const dispatch = internalAction({
  args: { campaignId: v.id("emailCampaigns"), cursor: v.union(v.string(), v.null()) },
  returns: v.null(),
  handler: async (ctx, args) => {
    const page = await ctx.runQuery(internal.admin.emails.campaignPage, { campaignId: args.campaignId, cursor: args.cursor });
    if (page === null || page.campaign.status !== "sending") return null;
    const c = page.campaign;
    const key = c.broadcast ? "admin.campaign" : "admin.direct";
    const b = await brand(ctx);
    const apiKey = env.RESEND_API_KEY ?? env.AUTH_RESEND_KEY;

    type D = { userId: Id<"users">; to: string; status: "sent" | "failed" | "skipped"; resendId?: string; error?: string };
    const deliveries: D[] = [];
    const outgoing: Array<{ userId: Id<"users">; to: string; mail: Awaited<ReturnType<typeof renderOne>>; oneClick?: string }> = [];
    for (const r of page.recipients) {
      if (c.broadcast && r.optedOut) {
        deliveries.push({ userId: r.userId, to: r.email, status: "skipped", error: "Opted out of announcements" });
        continue;
      }
      const token = c.broadcast ? await signUnsub(env.EMAIL_UNSUB_SECRET, r.userId) : null;
      const unsub = token ? unsubscribeUrl(b.siteUrl, r.userId, token) : undefined;
      const oneClick = token ? oneClickUnsubscribeUrl(b.siteUrl, r.userId, token) : undefined;
      outgoing.push({ userId: r.userId, to: r.email, oneClick, mail: await renderOne(b, key, c, { firstName: r.firstName, lastName: r.lastName, email: r.email }, unsub) });
    }

    if (outgoing.length && !apiKey) {
      for (const o of outgoing) deliveries.push({ userId: o.userId, to: o.to, status: "failed", error: "RESEND_API_KEY not configured" });
    } else if (outgoing.length) {
      const resend = new Resend(apiKey);
      const { data, error } = await resend.batch.send(
        outgoing.map((o) => ({
          from: env.EMAIL_FROM,
          replyTo: env.EMAIL_REPLY_TO,
          to: o.to,
          subject: o.mail.subject,
          html: o.mail.html,
          text: o.mail.text,
          ...(o.oneClick ? { headers: { "List-Unsubscribe": `<${o.oneClick}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" } } : {}),
        })),
      );
      outgoing.forEach((o, i) => {
        const id = data?.data?.[i]?.id;
        deliveries.push(
          error || !id
            ? { userId: o.userId, to: o.to, status: "failed", error: error ? `${error.name}: ${error.message}`.slice(0, 300) : "No id returned" }
            : { userId: o.userId, to: o.to, status: "sent", resendId: id },
        );
      });
    }
    if (deliveries.length) await ctx.runMutation(internal.admin.emails.recordBatch, { campaignId: args.campaignId, template: key, deliveries });

    if (!page.isDone) await ctx.scheduler.runAfter(1000, internal.admin.emailsNode.dispatch, { campaignId: args.campaignId, cursor: page.continueCursor });
    else await ctx.runMutation(internal.admin.emails.finish, { campaignId: args.campaignId });
    return null;
  },
});
