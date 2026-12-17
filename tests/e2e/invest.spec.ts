import { expect, test } from "@playwright/test";
import { randomBytes } from "node:crypto";
import { adminWith2fa, signUpAndVerify } from "./flows";
import { convexRun } from "./helpers";

// Phase 5 acceptance (UI side; the time-travel maths is covered by convex/investments.test.ts).
// Each run uses a unique plan name and retires only that plan (projects run in parallel).
let planName = "";
test.afterEach(() => {
  if (planName) convexRun("testing:retireE2EPlans", { name: planName });
});

test("admin creates a plan → user invests → editing the plan doesn't change the investment", async ({ page, browser }) => {
  test.setTimeout(420_000);
  planName = `E2E Growth ${randomBytes(4).toString("hex")}`;
  const admin = await adminWith2fa(browser);

  // Admin: create an active plan with the editor (live preview + projection).
  await admin.goto("/admin/plans/new");
  await admin.getByLabel("Tier label").fill("Growth");
  await admin.getByLabel("Plan name").fill(planName);
  await admin.getByLabel("Fixed rate (%)").fill("1.4");
  await admin.getByLabel("Rate period").selectOption("month");
  await admin.getByLabel("Term", { exact: true }).fill("12");
  await admin.getByLabel("Unit").selectOption("months");
  await admin.getByLabel("Minimum (USD)").fill("100");
  await admin.getByLabel("Maximum (USD)").fill("10000");
  await admin.getByLabel("Earnings credited").selectOption("monthly");
  await admin.getByLabel("Active (visible to users)").check();
  await expect(admin.getByText("Projection on $1,000")).toBeVisible();
  await expect(admin.getByRole("complementary", { name: "Card preview" }).getByText(planName)).toBeVisible();
  await admin.getByRole("button", { name: "Create plan" }).click();
  await expect(admin).toHaveURL(/\/admin\/plans\/[a-z0-9]+$/, { timeout: 30_000 });

  // User: funded, invests $1,000.
  const email = await signUpAndVerify(page, { tag: "investor", firstName: "Ivy", lastName: "Investor" });
  convexRun("testing:approveKyc", { email });
  convexRun("testing:creditBalance", { email, cents: 2_000_00 });
  await page.goto("/dashboard/plans");
  await page.getByRole("button", { name: `Invest in ${planName}` }).click();
  // Desktop: the panel sits beside the cards. Below 1024px it opens in a bottom sheet (MobilePlans.dc.html).
  const sheet = (page.viewportSize()?.width ?? 1440) < 1024;
  const panel = sheet ? page.getByRole("dialog") : page.getByRole("complementary", { name: "Invest" }).filter({ visible: true });
  await panel.getByLabel("Amount (USD)").fill("1000");
  await expect(panel.getByText("+$168.00")).toBeVisible(); // 1.4% × 12 on $1,000
  await panel.getByRole("button", { name: "Confirm investment" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Confirm investment" }).click();
  await expect(page.getByText("You're invested").filter({ visible: true })).toBeVisible({ timeout: 30_000 });
  await page.getByRole("link", { name: "View investment" }).filter({ visible: true }).click();
  await expect(page).toHaveURL(/\/dashboard\/investments\//, { timeout: 30_000 });
  await expect(page.getByText("1.4% per month").first()).toBeVisible();
  await expect(page.getByText("0/12")).toBeVisible();
  const investmentUrl = page.url();

  // Admin: change the rate → version 2 with the "keeps version 1" notice.
  await admin.reload();
  await admin.getByLabel("Fixed rate (%)").fill("1.6");
  await expect(admin.getByText(/Saving creates version 2\. 1 active investment keeps version 1\./)).toBeVisible({ timeout: 20_000 });
  await admin.getByRole("button", { name: "Save changes" }).click();
  await expect(admin.getByText("Saved as version 2")).toBeVisible({ timeout: 20_000 });

  // The user's investment still shows the terms they bought.
  await page.goto(investmentUrl);
  await expect(page.getByText("1.4% per month").first()).toBeVisible({ timeout: 20_000 });
  await page.goto("/dashboard/plans");
  await expect(page.getByText("1.6%").first()).toBeVisible({ timeout: 20_000 });
});
