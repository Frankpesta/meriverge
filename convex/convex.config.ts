import { defineApp } from "convex/server";
import { v } from "convex/values";
import rateLimiter from "@convex-dev/rate-limiter/convex.config.js";

// Declared env vars are typed (`import { env } from "./_generated/server"`) and validated at deploy time.
// Set them with `npx convex env set NAME value`. See .env.example.
const app = defineApp({
  env: {
    SITE_URL: v.string(),
    EMAIL_FROM: v.string(),
    EMAIL_REPLY_TO: v.string(),
    TOTP_ENCRYPTION_KEY: v.string(),
    EMAIL_UNSUB_SECRET: v.string(),
    TURNSTILE_SECRET_KEY: v.string(),
    RESEND_API_KEY: v.optional(v.string()),
    AUTH_RESEND_KEY: v.optional(v.string()),
    ADMIN_EMAILS: v.optional(v.string()),
    COINGECKO_API_KEY: v.optional(v.string()),
    /** "true" only on E2E test deployments: exposes the latest OTP to Playwright. Never set in production. */
    E2E: v.optional(v.literal("true")),
  },
});

app.use(rateLimiter);

export default app;
