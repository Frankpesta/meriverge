"use node";

import { render } from "@react-email/render";
import { v } from "convex/values";
import { Resend } from "resend";
import { isTemplateKey, templates } from "../../emails/registry";
import type { EmailBrand } from "../../emails/components/theme";
import { internal } from "../_generated/api";
import { env, internalAction, type ActionCtx } from "../_generated/server";
import { fail } from "../lib/errors";
import { rateLimiter } from "../lib/rateLimit";

// docs/09-emails.md §1: render React Email → Resend, always with a plain-text part, one emailDeliveries row per send.

async function loadBrand(ctx: ActionCtx): Promise<EmailBrand> {
  const s = await ctx.runQuery(internal.emails.data.brandSettings, {});
  return { siteUrl: env.SITE_URL.replace(/\/$/, ""), ...s };
}

async function deliver(
  ctx: ActionCtx,
  args: { to: string; template: string; subject: string; html: string; text: string; userId?: string },
): Promise<void> {
  const apiKey = env.RESEND_API_KEY ?? env.AUTH_RESEND_KEY;
  const userId = args.userId as never;
  if (!apiKey) {
    console.warn(`[email] RESEND_API_KEY not set — "${args.template}" not sent`);
    await ctx.runMutation(internal.emails.data.recordDelivery, {
      to: args.to,
      userId,
      template: args.template,
      status: "failed",
      error: "RESEND_API_KEY not configured",
    });
    return;
  }
  const resend = new Resend(apiKey);
  const { data, error } = await resend.emails.send({
    from: env.EMAIL_FROM,
    replyTo: env.EMAIL_REPLY_TO,
    to: args.to,
    subject: args.subject,
    html: args.html,
    text: args.text,
  });
  await ctx.runMutation(internal.emails.data.recordDelivery, {
    to: args.to,
    userId,
    template: args.template,
    status: error ? "failed" : "sent",
    resendId: data?.id,
    error: error ? `${error.name}: ${error.message}`.slice(0, 500) : undefined,
  });
  if (error) console.error(`[email] ${args.template} failed: ${error.name}`);
}

export const sendTemplate = internalAction({
  args: {
    to: v.string(),
    userId: v.optional(v.id("users")),
    template: v.string(),
    props: v.any(),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    if (!isTemplateKey(args.template)) throw new Error(`Unknown email template: ${args.template}`);
    const entry = templates[args.template];
    const props = (args.props ?? {}) as Record<string, unknown>;
    const element = entry.render(await loadBrand(ctx), props);
    const [html, text] = await Promise.all([render(element), render(element, { plainText: true })]);
    await deliver(ctx, {
      to: args.to,
      userId: args.userId,
      template: args.template,
      subject: entry.subject(props),
      html,
      text,
    });
    return null;
  },
});

/** Called from Convex Auth's sendVerificationRequest (convex/auth.ts). */
export const sendAuthCode = internalAction({
  args: { to: v.string(), code: v.string(), purpose: v.union(v.literal("verify"), v.literal("reset")) },
  returns: v.null(),
  handler: async (ctx, args) => {
    // OTP send: 5 / hour per address (docs/10 §5). Fails closed with a friendly error.
    const { ok } = await rateLimiter.limit(ctx, "otpSend", { key: args.to.toLowerCase() });
    if (!ok) fail("RATE_LIMITED", "Too many codes requested. Please wait a while and try again.");
    const key = args.purpose === "verify" ? "auth.verify" : "auth.reset";
    // Temporary (owner request): until Resend is configured, print the code to the Convex logs so accounts can
    // still be verified. Stops automatically once RESEND_API_KEY (or AUTH_RESEND_KEY) is set.
    if (!(env.RESEND_API_KEY ?? env.AUTH_RESEND_KEY)) {
      console.log(`[email:dev] ${args.purpose === "verify" ? "Verification" : "Password reset"} code for ${args.to}: ${args.code}`);
    }
    const entry = templates[key];
    const element = entry.render(await loadBrand(ctx), { code: args.code });
    const [html, text] = await Promise.all([render(element), render(element, { plainText: true })]);
    await deliver(ctx, { to: args.to, template: key, subject: entry.subject({ code: args.code }), html, text });
    if (env.E2E === "true") {
      await ctx.runMutation(internal.testing.recordOtp, { email: args.to, code: args.code });
    }
    return null;
  },
});
