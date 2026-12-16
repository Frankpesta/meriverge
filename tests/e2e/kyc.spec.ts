import { expect, test } from "@playwright/test";
import { adminWith2fa, signUpAndVerify, submitKyc } from "./flows";
import { convexRun } from "./helpers";

// Phase 3 acceptance (docs/11-build-plan.md): unapproved users reach only allowed routes; reject shows the
// reason and allows resubmission; approval unlocks the dashboard reactively.

test("KYC: allow-list → submit → reject with reason → resubmit → approve unlocks live", async ({ page, browser }) => {
  test.setTimeout(240_000);
  const email = await signUpAndVerify(page, { tag: "kyc", firstName: "Kemi", lastName: "Adeyemi" });

  // Allowed before approval: settings, notifications, verification. Everything else bounces back.
  for (const path of ["/dashboard/settings/profile", "/dashboard/notifications"]) {
    await page.goto(path);
    await expect(page).toHaveURL(new RegExp(`${path}$`));
  }
  for (const path of ["/dashboard", "/dashboard/deposit", "/dashboard/plans"]) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/dashboard\/verification$/);
  }

  await page.goto("/dashboard/verification");
  await submitKyc(page);

  const admin = await adminWith2fa(browser);
  const first = convexRun<string>("testing:latestSubmission", { email });
  await admin.goto(`/admin/kyc/${first}`);
  await expect(admin.getByText("Kemi Adeyemi").first()).toBeVisible({ timeout: 20_000 });
  await expect(admin.getByRole("button", { name: "Open ID — front" })).toBeVisible();
  await admin.getByLabel("Rejection reason (sent to user)").fill("The back of your ID is blurred — please upload a clearer photo.");
  await admin.getByRole("button", { name: "Reject with reason" }).click();
  await admin.getByRole("button", { name: "Reject & send reason" }).click();

  // User sees the reason without reloading and can resubmit.
  await expect(page.getByText("Your verification needs another look")).toBeVisible({ timeout: 20_000 });
  await expect(page.getByText(/back of your ID is blurred/)).toBeVisible();
  await submitKyc(page);

  const second = convexRun<string>("testing:latestSubmission", { email });
  expect(second).not.toBe(first);
  await admin.goto(`/admin/kyc/${second}`);
  await admin.getByRole("button", { name: "Approve & unlock dashboard" }).click();
  await admin.getByRole("button", { name: "Approve & unlock" }).click();

  // Reactive unlock: the open verification page moves to the dashboard by itself.
  await expect(page).toHaveURL(/\/dashboard(\?.*)?$/, { timeout: 20_000 });
  await expect(page.getByText("You're verified — your dashboard is unlocked.")).toBeVisible();
  await page.goto("/dashboard/deposit");
  await expect(page).not.toHaveURL(/verification/);
});
