import { expect, test } from "@playwright/test";
import { signUpAndVerify } from "./flows";
import { convexRun } from "./helpers";

// Phase 7 acceptance (UI): home numbers + chart render, transactions feed + search + entry detail, 360px layout.
test("dashboard home and transactions for a funded user", async ({ page }) => {
  test.setTimeout(240_000);
  const email = await signUpAndVerify(page, { tag: "home", firstName: "Hana", lastName: "Home" });
  convexRun("testing:approveKyc", { email });
  convexRun("testing:creditBalance", { email, cents: 2_000_00 });
  const mobile = (page.viewportSize()?.width ?? 1440) < 1024;

  await page.goto("/dashboard");
  await expect(page.getByText(/Good (morning|afternoon|evening), Hana/)).toBeVisible({ timeout: 60_000 });
  await expect(page.getByText("$2,000.00").filter({ visible: true }).first()).toBeVisible({ timeout: 30_000 });
  await expect(page.locator(".recharts-area").filter({ visible: true }).first()).toBeAttached({ timeout: 30_000 });
  if (!mobile) {
    await expect(page.getByText("Total balance").filter({ visible: true }).first()).toBeVisible();
    await expect(page.getByRole("tab", { name: "1Y" })).toBeVisible();
  }
  await expect(page.getByText("Deposit", { exact: true }).filter({ visible: true }).first()).toBeVisible();

  await page.goto("/dashboard/transactions");
  await expect(page.getByText("Total deposited")).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText("E2E test funding").filter({ visible: true }).first()).toBeVisible();
  await page.getByLabel("Filter transactions by reference").fill("DEP-E2E");
  await page.getByLabel("Filter transactions by reference").press("Enter");
  await expect(page).toHaveURL(/q=DEP-E2E/);
  await page.getByLabel("Transaction list").getByRole("link").filter({ visible: true }).first().click();
  await expect(page).toHaveURL(/\/dashboard\/transactions\/[a-z0-9]+$/, { timeout: 30_000 });
  await expect(page.getByText("Balance effect")).toBeVisible();
  await expect(page.getByText("+$2,000.00").first()).toBeVisible();

  if (mobile) {
    for (const path of ["/dashboard", "/dashboard/transactions"]) {
      await page.goto(path);
      await page.waitForLoadState("networkidle");
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow, `${path} overflows by ${overflow}px`).toBeLessThanOrEqual(0);
    }
  }
});
