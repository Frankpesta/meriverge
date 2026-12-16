import { defineConfig } from "vitest/config";
import path from "node:path";

// Convex function tests use convex-test, which needs the edge-runtime environment.
// Pure unit tests (lib/*, schedule maths) run in the same environment.
export default defineConfig({
  resolve: {
    alias: { "@": path.resolve(__dirname, ".") },
  },
  test: {
    environment: "edge-runtime",
    server: { deps: { inline: ["convex-test"] } },
    include: ["convex/**/*.test.ts", "lib/**/*.test.ts", "tests/unit/**/*.test.ts"],
    passWithNoTests: true,
  },
});
