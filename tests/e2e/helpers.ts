import { execFileSync } from "node:child_process";
import path from "node:path";

const CONVEX_CLI = path.resolve(__dirname, "../../node_modules/convex/bin/main.js");

/** Runs an internal Convex function on the dev deployment (requires E2E=true there). */
export function convexRun<T>(fn: string, args: Record<string, unknown>): T {
  // Call the CLI through node (no shell) so the JSON argument survives Windows quoting.
  const out = execFileSync(process.execPath, [CONVEX_CLI, "run", fn, JSON.stringify(args)], { encoding: "utf8" });
  const text = out.trim();
  return (text ? JSON.parse(text) : null) as T;
}

export async function latestOtp(email: string, timeoutMs = 20_000): Promise<string> {
  const end = Date.now() + timeoutMs;
  while (Date.now() < end) {
    const code = convexRun<string | null>("testing:latestOtp", { email });
    if (code) return code;
    await new Promise((r) => setTimeout(r, 1_000));
  }
  throw new Error(`No OTP for ${email}`);
}

export const uniqueEmail = (tag: string) => `e2e-${tag}-${Date.now()}-${Math.floor(Math.random() * 1e6)}@example.com`;
export const PASSWORD = "Correct-Horse-42!";
