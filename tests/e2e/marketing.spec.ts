import { expect, test } from "@playwright/test";

// Phase 1 acceptance: pages render, FAQ search, contact + newsletter (Turnstile test keys), mobile menu,
// reduced motion leaves content visible, and no horizontal page scroll at 360px.
const PAGES: Array<[string, RegExp]> = [
  ["/", /Capital,\s*converged\./],
  ["/about", /Trust, experience, expertise/],
  ["/services", /Everything you can\s*invest in/],
  ["/markets", /Markets, live\./],
  ["/help", /How can we help\?/],
  ["/legal", /Legal & compliance\./],
  ["/legal/terms", /Terms of service/],
];

test("marketing pages render without horizontal scroll", async ({ page }) => {
  test.setTimeout(240_000);
  for (const [path, heading] of PAGES) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(heading, { timeout: 60_000 });
    await expect(page.getByRole("contentinfo")).toContainText("Risk warning.");
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow, `${path} overflows by ${overflow}px`).toBeLessThanOrEqual(0);
  }
});

test("help: FAQ search and the contact form", async ({ page }) => {
  test.setTimeout(180_000);
  await page.goto("/help");
  await page.getByLabel("Search help articles").fill("two-factor");
  await expect(page.getByRole("button", { name: "How do I turn on two-factor authentication?" })).toBeVisible({ timeout: 30_000 });
  await expect(page.getByRole("button", { name: "How do I make a deposit?" })).toHaveCount(0);

  const form = page.getByRole("form", { name: "Contact form" });
  await form.getByRole("button", { name: "Send message" }).click();
  await expect(form.getByText("Enter your full name.")).toBeVisible();
  await form.getByLabel("Full name").fill("Ngozi E2E");
  await form.getByLabel("Email").fill(`e2e-contact-${Date.now()}@example.com`);
  await form.getByLabel("Subject").selectOption("deposits");
  await form.getByLabel("Your message").fill("Testing the contact form end to end.");
  await form.getByRole("button", { name: "Send message" }).click();
  await expect(page.getByText("Message sent")).toBeVisible({ timeout: 60_000 });
});

test("newsletter, mobile menu and reduced motion", async ({ page, browser }) => {
  test.setTimeout(180_000);
  await page.goto("/");
  await page.getByLabel("Email address").fill(`e2e-news-${Date.now()}@example.com`);
  await page.getByRole("button", { name: "Subscribe" }).click();
  await expect(page.getByText("you're on the list")).toBeVisible({ timeout: 60_000 });

  if ((page.viewportSize()?.width ?? 1440) < 1024) {
    await page.getByRole("button", { name: "Open menu" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("link", { name: "Markets" }).click();
    await expect(page).toHaveURL(/\/markets$/);
  }

  const ctx = await browser.newContext({ reducedMotion: "reduce" });
  const p = await ctx.newPage();
  await p.goto("/about");
  const why = p.getByRole("heading", { name: "Why Meriverge" });
  await why.scrollIntoViewIfNeeded();
  await expect(why).toBeVisible();
  const opacity = await why.evaluate((el) => getComputedStyle(el.closest(".mv-rv") ?? el).opacity);
  expect(opacity).toBe("1");
  await ctx.close();
});
