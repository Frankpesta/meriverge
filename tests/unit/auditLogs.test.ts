import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { expect, test } from "vitest";

// docs/10-security.md §2: no public query/mutation/action may read the auditLogs table.
// Public = exported `query(`, `mutation(` or `action(` (internal* builders are fine).
const CONVEX_DIR = path.resolve(__dirname, "../../convex");

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    if (name === "_generated" || name === "node_modules") return [];
    if (statSync(full).isDirectory()) return files(full);
    return /\.(ts|tsx)$/.test(name) && !name.endsWith(".test.ts") ? [full] : [];
  });
}

test("no public Convex function references auditLogs except via writeAudit", () => {
  const offenders: string[] = [];
  for (const file of files(CONVEX_DIR)) {
    const src = readFileSync(file, "utf8");
    // Split into exported function definitions and inspect public ones.
    const defs = src.split(/\nexport const /).slice(1);
    for (const def of defs) {
      const isPublic = /^\w+\s*=\s*(query|mutation|action)\(/.test(def);
      if (isPublic && /["']auditLogs["']/.test(def)) offenders.push(`${path.relative(CONVEX_DIR, file)}: ${def.split("=")[0].trim()}`);
    }
  }
  // Reads of the table are only allowed in lib/audit.ts (insert-only) and schema.ts.
  for (const file of files(CONVEX_DIR)) {
    const rel = path.relative(CONVEX_DIR, file).replace(/\\/g, "/");
    if (rel === "lib/audit.ts" || rel === "schema.ts") continue;
    if (/query\(\s*["']auditLogs["']\s*\)/.test(readFileSync(file, "utf8"))) offenders.push(`${rel}: reads auditLogs`);
  }
  expect(offenders).toEqual([]);
});
