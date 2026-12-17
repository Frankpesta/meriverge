import { expect, test, type Page } from "@playwright/test";
import { signUpAndVerify } from "./flows";
import { convexRun, PASSWORD } from "./helpers";

/** Sidebar button on desktop; on phones the sidebar lives in the "Open menu" drawer. */
async function clickSignOut(page: Page) {
  const button = page.getByRole("button", { name: "Sign out" }).filter({ visible: true });
  if (await button.count()) return button.first().click();
  await page.getByRole("button", { name: "Open menu" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Sign out" }).click();
}

// D63 regression: signing out of one account and immediately into another (user → admin) must always work —
// no late sign-out from the previous session may wipe the new one.
test("user signs out, admin signs in straight away", async ({ page, browser }) => {
  test.setTimeout(240_000);
  const other = await browser.newContext();
  const adminEmail = await signUpAndVerify(await other.newPage(), { tag: "switchadm", firstName: "Ada", lastName: "Switch" });
  await other.close();
  convexRun("testing:makeAdmin", { email: adminEmail });

  await signUpAndVerify(page, { tag: "switchusr", firstName: "Uma", lastName: "Switch" });
  // Slow network for sign-outs (as on a real connection): any late sign-out must not wipe the next session.
  await page.route("**/api/auth", async (route) => {
    if ((route.request().postData() ?? "").includes("auth:signOut")) await new Promise((r) => setTimeout(r, 4000));
    await route.continue();
  });
  await page.goto("/dashboard/verification");
  await clickSignOut(page);
  await expect(page).toHaveURL(/\/sign-in/, { timeout: 30_000 });

  // No waiting: type and submit immediately.
  await page.getByLabel("Email").fill(adminEmail);
  await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/admin\/account/, { timeout: 60_000 });
  await expect(page.locator("#signin-error")).toHaveCount(0);

  // And back again: admin signs out, the user signs in.
  await page.goto("/admin/account");
  await clickSignOut(page);
  await expect(page).toHaveURL(/\/sign-in/, { timeout: 30_000 });
});
