/// <reference types="vite/client" />
import { convexTest } from "convex-test";
import rateLimiterTest from "@convex-dev/rate-limiter/test";
import schema from "./schema";

// All Convex modules (includes _generated; test files are ignored by convex-test).
export const modules = import.meta.glob("./**/*.*s");

export function makeTest() {
  const t = convexTest(schema, modules);
  rateLimiterTest.register(t);
  return t;
}
