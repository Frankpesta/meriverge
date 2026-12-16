import { expect, test } from "@playwright/test";
import { randomBytes } from "node:crypto";
import { adminWith2fa, signUpAndVerify } from "./flows";
import { convexRun } from "./helpers";

// Phase 4 acceptance: wallet → deposit → admin approve credits exact cents; referral paid on first deposit.
const TRON = "TJRabPrwbZy45sbavfcjinPJC18kjpRTv8";

// Leave the dev deployment tidy: retire the E2E wallet even if the test fails midway.
test.afterEach(() => {
  convexRun("testing:retireWallets", { address: TRON });
});

test("wallet → referred user's deposit → admin approves → balance + referral reward", async ({ page, browser }) => {
  test.setTimeout(420_000);
  const admin = await adminWith2fa(browser);

  // Admin adds a USDT TRC20 wallet through the UI.
  await admin.goto("/admin/wallets");
  const form = admin.getByRole("form", { name: "Add wallet" });
  await form.getByLabel("Coin").fill("USDT");
  await form.getByLabel("Network").selectOption("trc20");
  await form.getByLabel("Wallet address").fill(TRON);
  await expect(form.getByAltText("QR preview")).toBeVisible();
  await form.getByRole("button", { name: "Save wallet" }).click();
  await expect(admin.getByText("USDT wallet added")).toBeVisible({ timeout: 20_000 });

  // Referrer gets their code.
  const referrerEmail = await signUpAndVerify(page, { tag: "referrer", firstName: "Rita", lastName: "Ref" });
  convexRun("testing:approveKyc", { email: referrerEmail });
  await page.goto("/dashboard/referrals");
  const code = (await page.locator("b.font-mono").first().textContent({ timeout: 20_000 }))!.trim();
  expect(code).toMatch(/^[A-Z2-9]{7}$/);

  // Friend arrives via /r/CODE; the code is prefilled on sign-up.
  const friendCtx = await browser.newContext();
  const friend = await friendCtx.newPage();
  await friend.goto(`/r/${code}`);
  await expect(friend).toHaveURL(/\/sign-up$/);
  await expect(friend.getByLabel(/Referral code/)).toHaveValue(code);
  const friendEmail = await signUpAndVerify(friend, { tag: "friend", firstName: "Femi", lastName: "Bello" });
  convexRun("testing:approveKyc", { email: friendEmail });

  // Deposit $125.00 on USDT · TRC20.
  await friend.goto("/dashboard/deposit");
  // Below 1024px the form is a 4-step wizard (MobileDeposit.dc.html); on desktop all four cards are visible.
  const wizard = (friend.viewportSize()?.width ?? 1440) < 1024;
  const next = async (name: RegExp) => {
    if (wizard) await friend.getByRole("button", { name }).click();
  };
  await friend.getByRole("radio", { name: /USDT\s*Tron \(TRC20\)/ }).first().click();
  await next(/^Continue$/);
  await friend.getByLabel("Amount in USD").fill("125");
  await next(/^Continue$/);
  await expect(friend.getByText(TRON).filter({ visible: true }).first()).toBeVisible();
  await next(/I've sent it/);
  await friend.getByLabel("Transaction hash (TxID)").fill(randomBytes(32).toString("hex"));
  await friend.getByRole("button", { name: "I've sent the payment" }).filter({ visible: true }).click();
  await expect(friend).toHaveURL(/\/dashboard\/deposits\//, { timeout: 20_000 });
  await expect(friend.getByText("Pending", { exact: true }).first()).toBeVisible();
  const depositId = friend.url().split("/deposits/")[1].split("?")[0];

  // Admin approves from the full review page.
  await admin.goto(`/admin/deposits/${depositId}`);
  await expect(admin.getByText("Femi Bello").first()).toBeVisible({ timeout: 20_000 });
  await expect(admin.getByLabel("USD to credit")).toHaveValue("125.00");
  await admin.getByLabel("I confirmed these funds arrived in the company wallet.").check();
  await admin.getByRole("button", { name: "Approve & credit" }).click();
  await admin.getByRole("alertdialog").getByRole("button", { name: "Approve & credit" }).click();
  await expect(admin.getByText(/approved — \$125\.00 credited \(\+\$6\.25 referral reward paid\)/)).toBeVisible({ timeout: 20_000 });

  // Friend's page updates live; balance card shows the credit.
  await expect(friend.getByText("Deposited", { exact: true }).first()).toBeVisible({ timeout: 20_000 });
  await friend.goto("/dashboard/settings/profile");
  await friend.setViewportSize({ width: 1440, height: 900 });
  await expect(friend.getByText("$125.00").first()).toBeVisible({ timeout: 20_000 });

  // Referrer sees the reward (5% of $125.00).
  await page.goto("/dashboard/referrals");
  await expect(page.getByText("Femi B.").filter({ visible: true }).first()).toBeVisible({ timeout: 20_000 });
  await expect(page.getByText("+$6.25").filter({ visible: true }).first()).toBeVisible();
  await friendCtx.close();
});
