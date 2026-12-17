import { expect, test, type Page } from "@playwright/test";
import { randomBytes } from "node:crypto";
import { generate } from "otplib";
import { adminWith2fa, signUpAndVerify } from "./flows";
import { convexRun } from "./helpers";

// Phase 6 acceptance: 2FA-protected withdrawal request → admin sends with payout hash → user sees Completed.
const TRON_COMPANY = "TJRabPrwbZy45sbavfcjinPJC18kjpRTv8";
const TRON_USER = "TQ9uKx9fYb3n1yJ8Ww2v5d4q7sRm1aB2cD";

test.afterEach(() => {
  convexRun("testing:retireWallets", { address: TRON_COMPANY });
});

/** A TOTP from a later 30 s step than `after` (replay protection rejects reused steps). */
async function freshCode(secret: string, after: number): Promise<string> {
  while (Math.floor(Date.now() / 30_000) <= after) await new Promise((r) => setTimeout(r, 1_000));
  return generate({ secret });
}

async function enable2fa(page: Page): Promise<{ secret: string; step: number }> {
  await page.goto("/dashboard/settings/security");
  await page.getByRole("button", { name: "Set up 2FA" }).click();
  const secret = (await page.locator("p.font-mono").first().textContent({ timeout: 30_000 }))!.trim();
  const step = Math.floor(Date.now() / 30_000);
  await page.getByLabel("Digit 1 of 6").fill(await generate({ secret }));
  await page.getByRole("button", { name: "Enable 2FA" }).click();
  await expect(page.getByText("Save your recovery codes")).toBeVisible({ timeout: 30_000 });
  await page.getByRole("button", { name: "I've saved them" }).click();
  return { secret, step };
}

test("2FA withdrawal → admin marks as sent → user sees Completed with hash", async ({ page, browser }) => {
  test.setTimeout(420_000);
  const admin = await adminWith2fa(browser);
  await admin.goto("/admin/wallets");
  const form = admin.getByRole("form", { name: "Add wallet" });
  await form.getByLabel("Coin").fill("USDT");
  await form.getByLabel("Network").selectOption("trc20");
  await form.getByLabel("Wallet address").fill(TRON_COMPANY);
  await form.getByRole("button", { name: "Save wallet" }).click();
  await expect(admin.getByText("USDT wallet added")).toBeVisible({ timeout: 30_000 });

  const email = await signUpAndVerify(page, { tag: "withdrawer", firstName: "Wale", lastName: "Drawer" });
  convexRun("testing:approveKyc", { email });
  convexRun("testing:creditBalance", { email, cents: 500_00 });
  const { secret, step } = await enable2fa(page);

  await page.goto("/dashboard/withdraw");
  await expect(page.getByText("$500.00").filter({ visible: true }).first()).toBeVisible({ timeout: 30_000 });
  await page.getByLabel("Coin & network").selectOption({ label: "USDT · Tron (TRC20)" });
  await page.getByLabel("Amount (USD)").fill("200");
  await page.getByLabel("Your wallet address").fill(TRON_USER);
  await expect(page.getByText("≈ $199.00 in USDT")).toBeVisible(); // $1 fee
  await page.getByLabel("Digit 1 of 6").fill(await freshCode(secret, step));
  await page.getByRole("button", { name: "Request withdrawal" }).click();
  const dialog = page.getByRole("alertdialog");
  await expect(dialog.getByText(TRON_USER.slice(0, 6))).toBeVisible();
  await dialog.getByRole("button", { name: "Request withdrawal" }).click();
  await expect(page).toHaveURL(/\/dashboard\/withdrawals\//, { timeout: 30_000 });
  await expect(page.getByText("Pending", { exact: true }).first()).toBeVisible();
  const withdrawalId = page.url().split("/withdrawals/")[1].split("?")[0];

  // Admin sends and records the payout hash.
  await admin.goto(`/admin/withdrawals/${withdrawalId}`);
  await expect(admin.getByText("Wale Drawer").first()).toBeVisible({ timeout: 30_000 });
  await expect(admin.getByText("$199.00").first()).toBeVisible();
  const payout = randomBytes(32).toString("hex");
  await admin.getByLabel("Payout transaction hash").fill(payout);
  await admin.getByRole("button", { name: "Mark as sent" }).click();
  await admin.getByRole("alertdialog").getByRole("button", { name: "Mark as sent" }).click();
  await expect(admin.getByText(/marked as sent/)).toBeVisible({ timeout: 30_000 });

  // User's page updates live.
  await expect(page.getByText("Completed", { exact: true }).first()).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText(payout.slice(0, 8)).first()).toBeVisible();
  await page.goto("/dashboard/withdraw");
  await expect(page.getByText("$300.00").filter({ visible: true }).first()).toBeVisible({ timeout: 30_000 }); // withdrawable left
});
