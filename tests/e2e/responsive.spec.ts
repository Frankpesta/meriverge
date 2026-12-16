import { expect, test } from "@playwright/test";
import { signUpAndVerify } from "./flows";

// CLAUDE.md rule 7: every page works at 360px with no horizontal page scroll.
test("no horizontal scroll at 360px on dashboard pages", async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 360, height: 780 });
  await signUpAndVerify(page, { tag: "r360" });
  for (const path of [
    "/dashboard/verification",
    "/dashboard/settings/profile",
    "/dashboard/settings/security",
    "/dashboard/settings/notifications",
    "/dashboard/notifications",
  ]) {
    await page.goto(path);
    await page.waitForLoadState("networkidle");
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow, `${path} overflows by ${overflow}px`).toBeLessThanOrEqual(0);
  }
  for (const path of ["/sign-in", "/sign-up"]) {
    await page.context().clearCookies();
    await page.goto(path);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow, `${path} overflows by ${overflow}px`).toBeLessThanOrEqual(0);
  }
});
