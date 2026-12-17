import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { api, internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { signUnsub, verifyUnsub } from "./lib/unsub";
import { signedInUser } from "./test.helpers";
import { adminSession } from "./test.money";
import { makeTest } from "./test.setup";

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-06-01T09:00:00Z"));
});
afterEach(() => vi.useRealTimers());

const BODY = { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "Hello {{firstName}}, news inside." }] }] };

describe("support tickets", () => {
  test("create → admin reply (answered, unread, notification + email) → user reply reopens; owner-only", async () => {
    const t = makeTest();
    const admin = await adminSession(t);
    const user = await signedInUser(t, { email: "ada@example.com" });
    const { ticketId, number } = await user.as.mutation(api.support.createTicket, { subject: "Deposit pending", category: "deposits", body: "Still pending", relatedRef: "dep-000123", attachmentIds: [] });
    expect(number).toBe(1001);
    let mine = await user.as.query(api.support.get, { ticketId });
    expect(mine?.ticket).toMatchObject({ status: "open", relatedRef: "DEP-000123" });

    await admin.as.mutation(api.admin.support.reply, { ticketId, body: "Looking into it now.", attachmentIds: [] });
    mine = await user.as.query(api.support.get, { ticketId });
    expect(mine?.ticket.status).toBe("answered");
    expect(mine?.messages.map((m) => m.authorName)).toEqual(["You", "Meriverge support"]);
    expect(await user.as.query(api.support.unreadCount, {})).toBe(1);
    const notes = await t.run((ctx) => ctx.db.query("notifications").collect());
    expect(notes.some((n) => n.kind === "support_reply" && n.userId === user.userId)).toBe(true);
    await t.finishAllScheduledFunctions(vi.runAllTimers);
    const sent = await t.run((ctx) => ctx.db.query("emailDeliveries").collect());
    expect(sent.some((d) => d.template === "support.reply")).toBe(true);

    await user.as.mutation(api.support.close, { ticketId });
    await user.as.mutation(api.support.reply, { ticketId, body: "One more thing", attachmentIds: [] });
    expect((await user.as.query(api.support.get, { ticketId }))?.ticket.status).toBe("open");

    const other = await signedInUser(t, { email: "x@example.com" });
    expect(await other.as.query(api.support.get, { ticketId })).toBeNull();
    await expect(other.as.mutation(api.support.reply, { ticketId, body: "hi", attachmentIds: [] })).rejects.toThrow(/not found/);
    const actions = await t.run(async (ctx) => (await ctx.db.query("auditLogs").collect()).map((a) => a.action));
    expect(actions).toEqual(expect.arrayContaining(["ticket.create", "ticket.reply", "ticket.status"]));
  });

  test("suspended users can open tickets; priority + status are audited", async () => {
    const t = makeTest();
    const admin = await adminSession(t);
    const user = await signedInUser(t, { email: "s@example.com", status: "suspended" });
    const { ticketId } = await user.as.mutation(api.support.createTicket, { subject: "Why suspended?", category: "account", body: "Please explain", attachmentIds: [] });
    await admin.as.mutation(api.admin.support.setPriority, { ticketId, priority: "high" });
    const high = await admin.as.query(api.admin.support.list, { filter: "high", paginationOpts: { numItems: 25, cursor: null } });
    expect(high.page.map((r) => r.id)).toEqual([ticketId]);
    await admin.as.mutation(api.admin.support.setStatus, { ticketId, status: "closed" });
    const actions = await t.run(async (ctx) => (await ctx.db.query("auditLogs").collect()).map((a) => a.action));
    expect(actions).toEqual(expect.arrayContaining(["ticket.priority", "ticket.status"]));
  });

  test("attachments must be the user's own uploads, max 3", async () => {
    const t = makeTest();
    const user = await signedInUser(t, { email: "a@example.com" });
    const ids = await t.run(async (ctx) => {
      const out: Id<"_storage">[] = [];
      for (let i = 0; i < 4; i++) out.push(await ctx.storage.store(new Blob(["x"], { type: "image/png" })));
      return out;
    });
    await expect(user.as.mutation(api.support.createTicket, { subject: "Files", category: "other", body: "see", attachmentIds: ids })).rejects.toThrow(/up to 3/);
    await expect(user.as.mutation(api.support.createTicket, { subject: "Files", category: "other", body: "see", attachmentIds: [ids[0]] })).rejects.toThrow(/upload the file again/);
  });
});

describe("admin emails", () => {
  async function setup() {
    const t = makeTest();
    const admin = await adminSession(t);
    const a = await signedInUser(t, { email: "a@example.com", kycStatus: "approved" });
    const b = await signedInUser(t, { email: "b@example.com", kycStatus: "approved" });
    await t.run((ctx) => ctx.db.patch("users", b.userId, { emailPrefs: { earnings: true, announcements: false } }));
    return { t, admin, a, b };
  }

  test("direct email: notification + always delivered (even when opted out of announcements); audited", async () => {
    const { t, admin, b } = await setup();
    const id = await admin.as.mutation(api.admin.emails.createDraft, { subject: "About your account", bodyJson: BODY, audience: { kind: "user", userId: b.userId } });
    await admin.as.mutation(api.admin.emails.sendNow, { campaignId: id });
    await t.finishAllScheduledFunctions(vi.runAllTimers);
    const c = await admin.as.query(api.admin.emails.get, { campaignId: id });
    expect(c).toMatchObject({ recipientCount: 1, skippedCount: 0, audienceLabel: "Ada Okafor" });
    // No RESEND_API_KEY in tests → the attempt is recorded as failed, never skipped.
    expect(c!.failedCount + c!.sentCount).toBe(1);
    const notes = await t.run((ctx) => ctx.db.query("notifications").collect());
    expect(notes.find((n) => n.kind === "admin_message")).toMatchObject({ userId: b.userId, title: "About your account", body: "Hello Ada, news inside." });
    const actions = await t.run(async (ctx) => (await ctx.db.query("auditLogs").collect()).map((x) => x.action));
    expect(actions).toEqual(expect.arrayContaining(["email.campaign.create", "email.direct.send"]));
  });

  test("broadcast: opted-out users are skipped, counters add up, one broadcast at a time", async () => {
    const { t, admin } = await setup();
    const preview = await admin.as.query(api.admin.emails.previewRecipients, { audience: { kind: "segment", segment: "kyc_approved" } });
    expect(preview).toMatchObject({ count: 1, optedOut: 1 });
    const id = await admin.as.mutation(api.admin.emails.createDraft, { subject: "News for {{firstName}}", bodyJson: BODY, audience: { kind: "all" }, ctaLabel: "Open", ctaUrl: "https://merivergesolutions.com" });
    const id2 = await admin.as.mutation(api.admin.emails.duplicate, { campaignId: id });
    await admin.as.mutation(api.admin.emails.sendNow, { campaignId: id });
    await expect(admin.as.mutation(api.admin.emails.sendNow, { campaignId: id2 })).rejects.toThrow(/still sending/);
    await t.finishAllScheduledFunctions(vi.runAllTimers);
    const c = await admin.as.query(api.admin.emails.get, { campaignId: id });
    expect(c?.skippedCount).toBe(1);
    expect(c!.sentCount + c!.failedCount + c!.skippedCount).toBe(2);
    expect(["sent", "failed"]).toContain(c?.status);
    const skipped = await admin.as.query(api.admin.emails.deliveries, { campaignId: id, status: "skipped", paginationOpts: { numItems: 10, cursor: null } });
    expect(skipped.page.map((d) => d.to)).toEqual(["b@example.com"]);
  });

  test("validation: https CTA, both label and link; schedule ≥ 5 min and the cron fires it", async () => {
    const { t, admin } = await setup();
    await expect(admin.as.mutation(api.admin.emails.createDraft, { subject: "x", bodyJson: BODY, audience: { kind: "all" }, ctaLabel: "Go", ctaUrl: "http://insecure.example" })).rejects.toThrow(/https/);
    await expect(admin.as.mutation(api.admin.emails.createDraft, { subject: "x", bodyJson: BODY, audience: { kind: "all" }, ctaLabel: "Go" })).rejects.toThrow(/both a label and a link/);
    const id = await admin.as.mutation(api.admin.emails.createDraft, { subject: "Later", bodyJson: BODY, audience: { kind: "all" } });
    await expect(admin.as.mutation(api.admin.emails.schedule, { campaignId: id, scheduledFor: Date.now() + 60_000 })).rejects.toThrow(/5 minutes/);
    await admin.as.mutation(api.admin.emails.schedule, { campaignId: id, scheduledFor: Date.now() + 10 * 60_000 });
    await t.mutation(internal.admin.emails.dispatchScheduled, {});
    await t.finishAllScheduledFunctions(vi.runAllTimers);
    expect((await admin.as.query(api.admin.emails.get, { campaignId: id }))?.status).toBe("scheduled");
    vi.setSystemTime(Date.now() + 11 * 60_000);
    await t.mutation(internal.admin.emails.dispatchScheduled, {});
    await t.finishAllScheduledFunctions(vi.runAllTimers);
    expect(["sent", "failed"]).toContain((await admin.as.query(api.admin.emails.get, { campaignId: id }))?.status);
  });

  test("unsubscribe: valid HMAC flips announcements; tampered tokens are rejected", async () => {
    const { t, a } = await setup();
    const token = await signUnsub("test-unsubscribe-secret", a.userId);
    expect(await verifyUnsub("test-unsubscribe-secret", a.userId, token)).toBe(true);
    expect(await verifyUnsub("test-unsubscribe-secret", a.userId, token.slice(0, -1) + (token.endsWith("A") ? "B" : "A"))).toBe(false);
    expect(await verifyUnsub("other-secret", a.userId, token)).toBe(false);

    const bad = await t.fetch("/unsubscribe", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ u: a.userId, t: token.slice(1) + "x" }) });
    expect(bad.status).toBe(400);
    const ok = await t.fetch("/unsubscribe", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ u: a.userId, t: token }) });
    expect(ok.status).toBe(200);
    const user = await t.run((ctx) => ctx.db.get("users", a.userId));
    expect(user?.emailPrefs?.announcements).toBe(false);
  });
});
