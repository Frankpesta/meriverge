import { expect, test } from "@playwright/test";
import { adminWith2fa, signUpAndVerify } from "./flows";
import { convexRun } from "./helpers";

// Phase 8 acceptance: overview → users search → profile → adjust balance (user sees it, never the reason)
// → global ledger → suspend / unsuspend → settings save; plus no horizontal page scroll at 360px.
test("admin users, adjustments, ledger, suspension and settings", async ({ page, browser }) => {
  test.setTimeout(420_000);
  const email = await signUpAndVerify(page, { tag: "adj", firstName: "Uche", lastName: "Adjust" });
  convexRun("testing:approveKyc", { email });
  convexRun("testing:creditBalance", { email, cents: 100_00 });
  const admin = await adminWith2fa(browser);
  const mobile = (admin.viewportSize()?.width ?? 1440) < 1024;

  await admin.goto("/admin");
  await expect(admin.getByText("Pending deposits")).toBeVisible({ timeout: 60_000 });
  await expect(admin.getByText("Money in vs money out")).toBeVisible();

  await admin.goto("/admin/users");
  await admin.getByLabel("Search users by name, email or reference").fill(email);
  await admin.getByLabel("Search users by name, email or reference").press("Enter");
  await admin.getByRole("row").filter({ hasText: email }).getByRole("link", { name: "Uche Adjust" }).click();
  await expect(admin).toHaveURL(/\/admin\/users\/[a-z0-9]+$/, { timeout: 30_000 });
  await expect(admin.getByRole("heading", { name: "Uche Adjust" })).toBeVisible({ timeout: 30_000 });

  // Adjust balance (drawer)
  await admin.getByRole("button", { name: "Adjust balance" }).click();
  const sheet = admin.getByRole("dialog");
  await sheet.getByLabel("Amount (USD)").fill("25");
  await sheet.getByLabel("Reason (required, internal)").fill("E2E internal reason never shown");
  await sheet.getByLabel("Note to user (optional)").fill("Goodwill credit");
  await sheet.getByRole("button", { name: "Credit balance" }).click();
  await admin.getByRole("alertdialog").getByRole("button", { name: "Credit balance" }).click();
  await expect(admin.getByText(/ADJ-\d+: available is now \$125\.00/)).toBeVisible({ timeout: 30_000 });

  // User sees the adjustment with the note — never the reason.
  await page.goto("/dashboard/transactions");
  await expect(page.getByText("Goodwill credit").filter({ visible: true }).first()).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText("E2E internal reason never shown")).toHaveCount(0);

  // Global ledger shows the reason to the admin.
  await admin.goto("/admin/transactions");
  await admin.getByLabel("Type").selectOption("admin_credit");
  await admin.getByRole("link", { name: /^ADJ-\d+$/ }).first().click();
  await expect(admin.getByText("E2E internal reason never shown")).toBeVisible({ timeout: 30_000 });
  await admin.getByRole("link", { name: "View user" }).click();

  // Suspend → the user is locked out → unsuspend.
  await admin.getByRole("button", { name: "Suspend account" }).click();
  await admin.getByRole("dialog").getByLabel("Reason (required)").fill("E2E suspension check");
  await admin.getByRole("dialog").getByRole("button", { name: "Suspend account" }).click();
  await expect(admin.getByText("Uche Adjust is suspended")).toBeVisible({ timeout: 30_000 });
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/dashboard\/suspended/, { timeout: 30_000 });
  await admin.getByRole("button", { name: "Unsuspend" }).click();
  await admin.getByRole("alertdialog").getByRole("button", { name: "Unsuspend" }).click();
  await expect(admin.getByText("Uche Adjust is active again")).toBeVisible({ timeout: 30_000 });

  // Settings: change and restore the deposit review time.
  await admin.goto("/admin/settings");
  const card = admin.getByRole("region", { name: "Deposits" });
  const hours = card.getByLabel("Review time (hours)");
  await expect(hours).toHaveValue(/\d+/, { timeout: 30_000 });
  const original = await hours.inputValue();
  await hours.fill(original === "12" ? "13" : "12");
  await card.getByRole("button", { name: "Save" }).click();
  await expect(admin.getByText("Deposits saved")).toBeVisible({ timeout: 30_000 });
  await hours.fill(original);
  await card.getByRole("button", { name: "Save" }).click();

  if (mobile) {
    for (const path of ["/admin", "/admin/users", "/admin/transactions", "/admin/settings"]) {
      await admin.goto(path);
      await admin.waitForLoadState("networkidle");
      const overflow = await admin.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow, `${path} overflows by ${overflow}px`).toBeLessThanOrEqual(0);
    }
  }
});
