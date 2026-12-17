import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { api, internal } from "./_generated/api";
import { signedInUser } from "./test.helpers";
import { adminSession, hash, makeWallet } from "./test.money";
import { makeTest } from "./test.setup";

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-07-01T09:00:00Z"));
});
afterEach(() => vi.useRealTimers());

describe("public marketing data", () => {
  test("settings expose only public fields; activity feed is off by default, then masked + rounded", async () => {
    const t = makeTest();
    const admin = await adminSession(t);
    const s = await t.query(api.public.settings, {});
    expect(Object.keys(s).sort()).toEqual(["company", "contact", "referralBps", "showActivityFeed"]);
    expect(s.showActivityFeed).toBe(false);

    const walletId = await makeWallet(t, admin);
    const user = await signedInUser(t, { email: "ada@example.com", kycStatus: "approved" });
    const d = await user.as.mutation(api.deposits.create, { walletId, claimedCents: 1_234_56, txHash: hash("f") });
    await admin.as.mutation(api.admin.payments.approveDeposit, { depositId: d.depositId, creditedCents: 1_234_56, confirmed: true });
    expect(await t.query(api.public.activityFeed, {})).toEqual([]);

    await admin.as.mutation(api.admin.settings.update, { section: { kind: "marketing", showActivityFeed: true } });
    const feed = await t.query(api.public.activityFeed, {});
    expect(feed).toHaveLength(1);
    expect(feed[0]).toMatchObject({ kind: "deposit", account: "10000•••", amountCents: 1_230_00, txId: "ffff…ffff" });
    expect(JSON.stringify(feed)).not.toContain("ada@example.com");
  });

  test("contact form: validation before the captcha, rate limit per email, admin alerted", async () => {
    const t = makeTest();
    await expect(t.action(api.public.submitContact, { name: "A", email: "x@example.com", subject: "other", message: "Hello there, a question", captchaToken: "x".repeat(20) })).rejects.toThrow(/full name/);
    await expect(t.action(api.public.submitContact, { name: "Ada", email: "nope", subject: "other", message: "Hello there, a question", captchaToken: "x".repeat(20) })).rejects.toThrow(/valid email/);
    await t.run((ctx) => ctx.db.insert("settings", { key: "platform", referralBps: 500, requireTwoFactorForWithdrawals: false, maintenanceMode: false, adminNotifyEmail: "ops@example.com", depositReviewHours: 24, contact: { phone: "", email: "", whatsapp: "", telegram: "", address: "" }, company: { legalName: "", rcNumber: "", jurisdiction: "", incorporatedOn: "", regulator: "", licenceNumber: "" }, showActivityFeed: false, updatedAt: 0 }));
    for (let i = 0; i < 5; i++) {
      await t.mutation(internal.public.insertContact, { name: "Ada", email: "ada@example.com", subject: "Deposits", message: `Message number ${i}` });
    }
    await expect(t.mutation(internal.public.insertContact, { name: "Ada", email: "ada@example.com", subject: "Deposits", message: "One too many" })).rejects.toThrow(/Too many attempts/);
    expect(await t.run((ctx) => ctx.db.query("contactMessages").collect())).toHaveLength(5);
    await t.finishAllScheduledFunctions(vi.runAllTimers);
    const alerts = await t.run((ctx) => ctx.db.query("emailDeliveries").collect());
    expect(alerts.filter((a) => a.template === "admin.contact_new" && a.to === "ops@example.com")).toHaveLength(5);
  });

  test("newsletter is idempotent", async () => {
    const t = makeTest();
    await t.mutation(internal.public.insertSubscriber, { email: "a@example.com" });
    await t.mutation(internal.public.insertSubscriber, { email: "a@example.com" });
    expect(await t.run((ctx) => ctx.db.query("newsletterSubscribers").collect())).toHaveLength(1);
  });
});
