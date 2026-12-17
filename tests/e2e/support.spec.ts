import { expect, test } from "@playwright/test";
import { adminWith2fa, signUpAndVerify } from "./flows";

// Phase 9 acceptance: ticket → admin reply → user sees it; admin direct email from the ticket → user notification;
// plus no horizontal page scroll at 360px on the new pages.
test("support ticket round trip and a direct email", async ({ page, browser }) => {
  test.setTimeout(420_000);
  await signUpAndVerify(page, { tag: "sup", firstName: "Sade", lastName: "Support" });
  const mobile = (page.viewportSize()?.width ?? 1440) < 1024;
  const subject = `Deposit question ${Date.now()}`;

  await page.goto("/dashboard/support/new?ref=DEP-000123");
  await expect(page.getByLabel("Related reference (optional)")).toHaveValue("DEP-000123", { timeout: 60_000 });
  await expect(page.getByLabel("Category")).toHaveValue("deposits");
  await page.getByLabel("Subject").fill(subject);
  await page.getByLabel("Message").fill("My deposit is still pending after an hour.");
  await page.getByRole("button", { name: "Send ticket" }).click();
  await expect(page).toHaveURL(/\/dashboard\/support\/[a-z0-9]+$/, { timeout: 60_000 });
  await expect(page.getByText("My deposit is still pending after an hour.")).toBeVisible({ timeout: 30_000 });
  const ticketNumber = (await page.getByText(/#T-\d+/).first().textContent())!.match(/T-(\d+)/)![1];

  const admin = await adminWith2fa(browser);
  await admin.goto("/admin/support");
  await admin.getByLabel("Search tickets by number or customer email").fill(`T-${ticketNumber}`);
  await admin.getByLabel("Search tickets by number or customer email").press("Enter");
  await admin.getByRole("link", { name: new RegExp(subject) }).click();
  await expect(admin.getByText("My deposit is still pending after an hour.")).toBeVisible({ timeout: 30_000 });
  await admin.getByLabel("Reply to customer").fill("We can see it on-chain — approving shortly.");
  await admin.getByRole("button", { name: "Send" }).click();
  await expect(admin.getByLabel("Status")).toHaveValue("answered", { timeout: 30_000 });

  // The user sees the reply live (no reload) from "Meriverge support".
  await expect(page.getByText("We can see it on-chain — approving shortly.")).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText(/Meriverge support ·/)).toBeVisible();

  // Direct email from the ticket's customer card.
  await admin.getByRole("link", { name: "Send email" }).click();
  await expect(admin).toHaveURL(/\/admin\/emails\/new\?userId=/, { timeout: 30_000 });
  await expect(admin.getByText("Sade Support").first()).toBeVisible({ timeout: 30_000 });
  await admin.getByLabel("Subject").fill("About your deposit, {{firstName}}");
  await admin.getByRole("textbox", { name: "Message" }).click();
  await admin.keyboard.type("Hi {{firstName}}, your deposit is being reviewed.");
  await expect(admin.frameLocator("iframe[title='Email preview']").getByRole("heading", { name: /About your deposit/ })).toBeVisible({ timeout: 30_000 });
  await admin.getByRole("button", { name: "Send now" }).click();
  await admin.getByRole("alertdialog").getByRole("button", { name: "Send now" }).click();
  await expect(admin).toHaveURL(/\/admin\/emails\/[a-z0-9]+$/, { timeout: 30_000 });
  await expect(admin.getByText(/^(Sent|Failed)$/).first()).toBeVisible({ timeout: 60_000 });

  // The user gets an in-app notification with merge fields filled in.
  await page.goto("/dashboard/notifications");
  await expect(page.getByText("About your deposit, Sade")).toBeVisible({ timeout: 30_000 });

  if (mobile) {
    for (const [p, path] of [
      [page, "/dashboard/support"],
      [admin, "/admin/support"],
      [admin, "/admin/emails/new"],
      [admin, "/admin/emails"],
    ] as const) {
      await p.goto(path);
      await p.waitForLoadState("networkidle");
      const overflow = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow, `${path} overflows by ${overflow}px`).toBeLessThanOrEqual(0);
    }
  }
});
