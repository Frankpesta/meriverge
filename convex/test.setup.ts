/// <reference types="vite/client" />
import { convexTest } from "convex-test";
import rateLimiterTest from "@convex-dev/rate-limiter/test";
import schema from "./schema";

// All Convex modules (includes _generated; test files are ignored by convex-test).
// Defaults so scheduled email actions can render in tests (test-only file, never deployed as a function).
/* eslint-disable @convex-dev/no-process-env */
process.env.SITE_URL ??= "http://localhost:3000";
process.env.EMAIL_FROM ??= "Meriverge <test@example.com>";
process.env.EMAIL_REPLY_TO ??= "support@example.com";
process.env.EMAIL_UNSUB_SECRET ??= "test-unsubscribe-secret";
process.env.TURNSTILE_SECRET_KEY ??= "1x0000000000000000000000000000000AA";
/* eslint-enable @convex-dev/no-process-env */

export const modules = import.meta.glob("./**/*.*s");

export function makeTest() {
  const t = convexTest(schema, modules);
  rateLimiterTest.register(t);
  return t;
}
