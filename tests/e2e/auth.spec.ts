import { expect, test, type Page } from "@playwright/test";
import { convexRun, latestOtp, PASSWORD, uniqueEmail } from "./helpers";

// Phase 2 acceptance (docs/11-build-plan.md): sign up → OTP → /dashboard/verification; protected routes
// redirect; an admin lands on /admin (→ /admin/account until 2FA is on).

async function signUp(page: Page, email: string) {
  await page.goto("/sign-up");
  await page.getByLabel("First name").fill("Ada");
  await page.getByLabel("Last name").fill("Okafor");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Country").selectOption("NG");
  await page.getByLabel("Phone").fill("+2348012345678");
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByLabel(/I agree to the/).check();
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/\/verify-email/, { timeout: 30_000 });
}

async function enterOtp(page: Page, email: string) {
  const code = await latestOtp(email);
  await page.getByLabel("Digit 1 of 6").fill(code); // multi-digit input fills all boxes
}

test("sign up → verify email → lands on /dashboard/verification", async ({ page }) => {
  const email = uniqueEmail("signup");
  await signUp(page, email);
  await enterOtp(page, email);
  await expect(page).toHaveURL(/\/dashboard\/verification$/, { timeout: 30_000 });
  await expect(page.getByRole("heading", { name: "Verify your identity" })).toBeVisible();

  // KYC gate: other dashboard routes bounce back to verification.
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/dashboard\/verification$/);
});

test("protected routes redirect signed-out visitors to sign-in with next", async ({ page }) => {
  await page.goto("/dashboard/plans");
  await expect(page).toHaveURL(/\/sign-in\?next=%2Fdashboard%2Fplans/);
  await page.goto("/admin/users");
  await expect(page).toHaveURL(/\/sign-in\?next=%2Fadmin%2Fusers/);
});

test("wrong password shows a generic error", async ({ page }) => {
  await page.goto("/sign-in");
  await page.getByLabel("Email").fill("nobody@example.com");
  await page.getByLabel("Password", { exact: true }).fill("Wrong-password-123");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.locator("#signin-error")).toContainText(/Incorrect email or password/, { timeout: 20_000 });
});

test("an admin signs in and is sent to 2FA setup; users can't see /admin", async ({ page, browser }) => {
  test.setTimeout(120_000); // sign-up + OTP + promotion + a second sign-in
  const email = uniqueEmail("admin");
  await signUp(page, email);
  await enterOtp(page, email);
  await expect(page).toHaveURL(/\/dashboard\/verification$/, { timeout: 30_000 });

  // A normal user gets a 404 for /admin.
  const res = await page.goto("/admin");
  expect(res?.status()).toBe(404);

  convexRun("testing:makeAdmin", { email });
  const ctx = await browser.newContext();
  const fresh = await ctx.newPage();
  await fresh.goto("/sign-in");
  await fresh.getByLabel("Email").fill(email);
  await fresh.getByLabel("Password", { exact: true }).fill(PASSWORD);
  await fresh.getByRole("button", { name: "Sign in" }).click();
  await expect(fresh).toHaveURL(/\/admin\/account/, { timeout: 30_000 });
  await ctx.close();
});
