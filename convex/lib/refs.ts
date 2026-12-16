import type { MutationCtx } from "../_generated/server";

// docs/03-data-model.md §4. Counters are read and patched in the same mutation, so refs are gapless
// and two concurrent mutations can't both commit the same value.

export type RefPrefix = "DEP" | "WDR" | "INV" | "ERN" | "MAT" | "RIN" | "REF" | "ADJ" | "CAN";

async function bump(ctx: MutationCtx, name: string, start: number): Promise<number> {
  const row = await ctx.db
    .query("counters")
    .withIndex("by_name", (q) => q.eq("name", name))
    .unique();
  if (row === null) {
    await ctx.db.insert("counters", { name, value: start });
    return start;
  }
  const value = row.value + 1;
  await ctx.db.patch("counters", row._id, { value });
  return value;
}

export async function nextRef(ctx: MutationCtx, prefix: RefPrefix): Promise<string> {
  const n = await bump(ctx, prefix, 1);
  return `${prefix}-${String(n).padStart(6, "0")}`;
}

/** User public reference, "MV-104233". Starts at 100001 so refs are always 6 digits. */
export async function nextPublicRef(ctx: MutationCtx): Promise<string> {
  const n = await bump(ctx, "MV", 100001);
  return `MV-${n}`;
}

/** Support ticket number, shown as T-1001. */
export async function nextTicketNumber(ctx: MutationCtx): Promise<number> {
  return await bump(ctx, "TICKET", 1001);
}

const REFERRAL_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no 0/O/1/I

/** Unique 7-char referral code. */
export async function newReferralCode(ctx: MutationCtx): Promise<string> {
  for (let attempt = 0; attempt < 10; attempt++) {
    const bytes = new Uint8Array(7);
    crypto.getRandomValues(bytes);
    const code = Array.from(bytes, (b) => REFERRAL_ALPHABET[b % REFERRAL_ALPHABET.length]).join("");
    const clash = await ctx.db
      .query("users")
      .withIndex("by_referralCode", (q) => q.eq("referralCode", code))
      .first();
    if (clash === null) return code;
  }
  throw new Error("Could not allocate a unique referral code");
}
