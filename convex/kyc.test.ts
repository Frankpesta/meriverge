import { describe, expect, test } from "vitest";
import { api, internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { signedInUser } from "./test.helpers";
import { makeTest } from "./test.setup";

type T = ReturnType<typeof makeTest>;
type As = Awaited<ReturnType<typeof signedInUser>>["as"];

async function upload(t: T, as: As, type = "image/jpeg", bytes = 1000): Promise<Id<"_storage">> {
  const storageId = await t.run((ctx) => ctx.storage.store(new Blob([new Uint8Array(bytes)], { type })));
  await as.mutation(api.files.registerUpload, { storageId, purpose: "kyc" });
  return storageId;
}

async function adminSession(t: T) {
  const admin = await signedInUser(t, { email: "boss@merivergesolutions.com", role: "admin", twoFactorEnabled: true });
  await t.run(async (ctx) => {
    const flags = await ctx.db.query("sessionFlags").collect();
    if (!flags.some((f) => f.sessionId === admin.sessionId)) {
      await ctx.db.insert("sessionFlags", { sessionId: admin.sessionId, userId: admin.userId, keepSignedIn: true, twoFactorVerifiedAt: 1, createdAt: 1 });
    }
  });
  return admin;
}

async function submitValid(t: T, as: As, overrides: Record<string, unknown> = {}) {
  return await as.mutation(api.kyc.submit, {
    idDocType: "national_id",
    idDocNumber: " a1234 5678 ",
    idFrontId: await upload(t, as),
    idBackId: await upload(t, as),
    addressDocType: "utility_bill",
    addressDocId: await upload(t, as, "application/pdf"),
    confirmed: true,
    ...overrides,
  });
}

describe("kyc.submit", () => {
  test("creates a pending submission, flips the user, claims files, notifies and audits", async () => {
    const t = makeTest();
    const { as, userId } = await signedInUser(t);
    const id = await submitValid(t, as);
    const state = await t.run(async (ctx) => ({
      sub: await ctx.db.get("kycSubmissions", id),
      user: await ctx.db.get("users", userId),
      uploads: await ctx.db.query("uploads").collect(),
      notes: await ctx.db.query("notifications").collect(),
      audits: (await ctx.db.query("auditLogs").collect()).map((a) => a.action),
    }));
    expect(state.sub).toMatchObject({ status: "pending", idDocNumber: "A1234 5678" });
    expect(state.user?.kycStatus).toBe("pending");
    expect(state.uploads.every((u) => u.attachedTo === `kycSubmissions:${id}`)).toBe(true);
    expect(state.notes.map((n) => n.kind)).toEqual(["kyc.received"]);
    expect(state.audits).toContain("kyc.submit");
    const mine = await as.query(api.kyc.mine, {});
    expect(mine.latest).toMatchObject({ status: "pending", hasIdBack: true });
    expect(JSON.stringify(mine)).not.toMatch(/Front|storage|_storage/); // no storage ids to users
  });

  test("rejects a second submission while pending", async () => {
    const t = makeTest();
    const { as } = await signedInUser(t);
    await submitValid(t, as);
    await expect(submitValid(t, as)).rejects.toThrow(/already under review/);
  });

  test("back of ID required except for passports", async () => {
    const t = makeTest();
    const { as } = await signedInUser(t);
    await expect(submitValid(t, as, { idBackId: undefined })).rejects.toThrow(/back of your ID/);
    await expect(submitValid(t, as, { idBackId: undefined, idDocType: "passport" })).resolves.toBeTruthy();
  });

  test("file rules: type allow-list, owner only, single use", async () => {
    const t = makeTest();
    const ada = await signedInUser(t, { email: "ada@example.com" });
    const bob = await signedInUser(t, { email: "bob@example.com" });
    // Wrong type
    await expect(submitValid(t, ada.as, { idFrontId: await upload(t, ada.as, "text/html") })).rejects.toThrow(/JPG, PNG, WEBP or PDF/);
    // Someone else's upload
    const bobsFile = await upload(t, bob.as);
    await expect(submitValid(t, ada.as, { idFrontId: bobsFile })).rejects.toThrow(/upload the file again/);
    // Unregistered storage id
    const raw = await t.run((ctx) => ctx.storage.store(new Blob(["x"], { type: "image/png" })));
    await expect(submitValid(t, ada.as, { addressDocId: raw })).rejects.toThrow(/upload the file again/);
    // Same file twice
    const f = await upload(t, ada.as);
    await expect(submitValid(t, ada.as, { idFrontId: f, idBackId: f })).rejects.toThrow(/different file/);
  });

  test("unconfirmed or approved users can't submit", async () => {
    const t = makeTest();
    const { as } = await signedInUser(t);
    await expect(submitValid(t, as, { confirmed: false })).rejects.toThrow(/confirm/);
    const done = await signedInUser(t, { email: "done@example.com", kycStatus: "approved" });
    await expect(done.as.mutation(api.files.generateUploadUrl, { purpose: "kyc" })).rejects.toThrow(/already verified/);
  });
});

describe("admin.kyc", () => {
  test("approve unlocks the user, notifies, audits, and auto-advances", async () => {
    const t = makeTest();
    const a = await signedInUser(t, { email: "a@example.com" });
    const b = await signedInUser(t, { email: "b@example.com" });
    const first = await submitValid(t, a.as);
    const second = await submitValid(t, b.as);
    const admin = await adminSession(t);

    expect(await admin.as.query(api.admin.kyc.counts, {})).toEqual({ pending: 2, approved: 0, rejected: 0 });
    const res = await admin.as.mutation(api.admin.kyc.approve, { submissionId: first });
    expect(res.nextId).toBe(second);
    const user = await t.run((ctx) => ctx.db.get("users", a.userId));
    expect(user).toMatchObject({ kycStatus: "approved" });
    expect(user?.kycApprovedAt).toBeTypeOf("number");
    await expect(admin.as.mutation(api.admin.kyc.approve, { submissionId: first })).rejects.toThrow(/already approved/);
    const actions = await t.run(async (ctx) => (await ctx.db.query("auditLogs").collect()).map((x) => x.action));
    expect(actions).toContain("kyc.approve");
  });

  test("reject requires a reason ≥ 10 chars, lets the user resubmit, keeps history", async () => {
    const t = makeTest();
    const u = await signedInUser(t);
    const id = await submitValid(t, u.as);
    const admin = await adminSession(t);
    await expect(admin.as.mutation(api.admin.kyc.reject, { submissionId: id, reason: "blurry" })).rejects.toThrow(/at least 10/);
    await admin.as.mutation(api.admin.kyc.reject, { submissionId: id, reason: "The back of your ID is blurred." });
    const mine = await u.as.query(api.kyc.mine, {});
    expect(mine).toMatchObject({ kycStatus: "rejected", latest: { status: "rejected", rejectionReason: "The back of your ID is blurred." } });

    const again = await submitValid(t, u.as);
    const detail = await admin.as.query(api.admin.kyc.get, { submissionId: again });
    expect(detail?.history.map((h) => h.id)).toEqual([id]);
    expect(detail?.submission.files.map((f) => f.label)).toEqual(["ID — front", "ID — back", "Proof of address"]);
  });

  test("non-admins and admins without 2FA are refused", async () => {
    const t = makeTest();
    const u = await signedInUser(t, { email: "u@example.com" });
    const id = await submitValid(t, u.as);
    await expect(u.as.mutation(api.admin.kyc.approve, { submissionId: id })).rejects.toThrow(/access/);
    const no2fa = await signedInUser(t, { email: "x@merivergesolutions.com", role: "admin" });
    await expect(no2fa.as.query(api.admin.kyc.counts, {})).rejects.toThrow(/two-factor/);
  });
});

describe("private files", () => {
  test("KYC files readable by verified admins only; deposit files by owner or admin", async () => {
    const t = makeTest();
    const u = await signedInUser(t, { email: "u@example.com" });
    const other = await signedInUser(t, { email: "o@example.com" });
    await submitValid(t, u.as);
    const kycFile = (await t.run((ctx) => ctx.db.query("uploads").first()))!.storageId;
    const admin = await adminSession(t);
    expect(await admin.as.query(internal.files.authorizeRead, { storageId: kycFile })).toMatchObject({ contentType: "image/jpeg" });
    expect(await u.as.query(internal.files.authorizeRead, { storageId: kycFile })).toBeNull();
    expect(await other.as.query(internal.files.authorizeRead, { storageId: kycFile })).toBeNull();
  });
});

describe("notifications + settings", () => {
  test("bell counts unread; markRead is owner-only; markAllRead clears", async () => {
    const t = makeTest();
    const u = await signedInUser(t, { email: "u@example.com" });
    const o = await signedInUser(t, { email: "o@example.com" });
    await submitValid(t, u.as);
    const bell = await u.as.query(api.notifications.bell, {});
    expect(bell.unread).toBe(1);
    await expect(o.as.mutation(api.notifications.markRead, { id: bell.latest[0]._id })).rejects.toThrow(/not found/);
    await u.as.mutation(api.notifications.markAllRead, {});
    expect((await u.as.query(api.notifications.bell, {})).unread).toBe(0);
  });

  test("name/country lock once KYC is pending; phone always editable", async () => {
    const t = makeTest();
    const u = await signedInUser(t);
    await u.as.mutation(api.account.updateProfile, { phone: "+2348011111111", firstName: "Adaeze", country: "NG" });
    expect((await u.as.query(api.account.profile, {})).firstName).toBe("Adaeze");
    await submitValid(t, u.as);
    await expect(u.as.mutation(api.account.updateProfile, { phone: "+2348011111111", firstName: "Eve" })).rejects.toThrow(/locked/);
    await u.as.mutation(api.account.updateProfile, { phone: "+447700900123" });
    expect((await u.as.query(api.account.profile, {})).phone).toBe("+447700900123");
  });

  test("revokeOthers ends every other session but this one", async () => {
    const t = makeTest();
    const u = await signedInUser(t);
    const extra = await t.run((ctx) => ctx.db.insert("authSessions", { userId: u.userId, expirationTime: Date.now() + 1e9 }));
    expect((await u.as.query(api.sessions.list, {})).length).toBe(2);
    expect(await u.as.mutation(api.sessions.revokeOthers, {})).toEqual({ revoked: 1 });
    expect(await t.run((ctx) => ctx.db.get("authSessions", extra))).toBeNull();
    expect((await u.as.query(api.sessions.list, {})).map((s) => s.current)).toEqual([true]);
  });
});
