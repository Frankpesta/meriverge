import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import convexPlugin from "@convex-dev/eslint-plugin";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  ...convexPlugin.configs.recommended,
  {
    // CLAUDE.md rule 4: every public Convex function starts with a guard
    // (requireUser / requireApprovedUser / requireAdmin, or assert*/check* for public endpoints).
    files: ["convex/**/*.ts"],
    rules: {
      "@convex-dev/require-access-control": "error",
      "@convex-dev/import-wrong-runtime": "error",
    },
  },
  globalIgnores([".next/**", "out/**", "build/**", "next-env.d.ts", "convex/_generated/**", "playwright-report/**"]),
]);

export default eslintConfig;
