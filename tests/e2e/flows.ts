import { expect, type Browser, type Page } from "@playwright/test";
import { generate } from "otplib";
import { convexRun, latestOtp, PASSWORD, uniqueEmail } from "./helpers";

// Reusable E2E flows shared by the phase specs.

export async function signUpAndVerify(page: Page, opts: { tag: string; firstName?: string; lastName?: string }) {
  const email = uniqueEmail(opts.tag);
  await page.goto("/sign-up");
  await page.getByLabel("First name").fill(opts.firstName ?? "Ada");
  await page.getByLabel("Last name").fill(opts.lastName ?? "Okafor");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Country").selectOption("NG");
  await page.getByLabel("Phone").fill("+2348012345678");
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByLabel(/I agree to the/).check();
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/\/verify-email/, { timeout: 60_000 });
  await page.getByLabel("Digit 1 of 6").fill(await latestOtp(email));
  await expect(page).toHaveURL(/\/dashboard\/verification$/, { timeout: 60_000 });
  return email;
}

/** A tiny valid PNG (1×1) for upload tests. */
export const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64",
);

export async function submitKyc(page: Page) {
  // Two-sided document, so both upload tiles are exercised (passport is the default and has no back).
  await page.locator("#idType").selectOption("national_id");
  await page.getByLabel("Document number").fill("A12345678");
  await page.getByLabel("Upload Front of ID").setInputFiles({ name: "front.png", mimeType: "image/png", buffer: PNG });
  await expect(page.getByText("✓ front.png")).toBeVisible({ timeout: 20_000 });
  await page.getByLabel("Upload Back of ID").setInputFiles({ name: "back.png", mimeType: "image/png", buffer: PNG });
  await expect(page.getByText("✓ back.png")).toBeVisible({ timeout: 20_000 });
  await page.getByLabel("Upload Upload proof of address").setInputFiles({ name: "bill.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4\n%%EOF\n") });
  await expect(page.getByText("✓ bill.pdf")).toBeVisible({ timeout: 20_000 });
  await page.getByLabel("I confirm these documents are genuine and belong to me.").check();
  await page.getByRole("button", { name: "Submit for review" }).click();
  await expect(page.getByRole("heading", { name: "Documents under review" })).toBeVisible({ timeout: 20_000 });
}

/** New admin in its own browser context, with 2FA enabled through the real UI. */
export async function adminWith2fa(browser: Browser): Promise<Page> {
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  const email = await signUpAndVerify(page, { tag: "admin", firstName: "Grace", lastName: "Admin" });
  convexRun("testing:makeAdmin", { email });
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/admin\/account/, { timeout: 20_000 });
  await page.getByRole("button", { name: "Set up 2FA" }).click();
  const key = (await page.locator("p.font-mono").first().textContent({ timeout: 20_000 }))!.trim();
  await page.getByLabel("Digit 1 of 6").fill(await generate({ secret: key }));
  await page.getByRole("button", { name: "Enable 2FA" }).click();
  await expect(page.getByText("Save your recovery codes")).toBeVisible({ timeout: 20_000 });
  await page.getByRole("button", { name: "I've saved them" }).click();
  return page;
}
