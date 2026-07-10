import { test, expect } from "@playwright/test";
import { expectNoPhoneNumbers, supabaseConfigured } from "./helpers";

/**
 * Anonymous smoke + §4 masking: public pages render and never leak seller
 * identity, exact addresses or phone numbers. Needs a seeded Supabase.
 */
test.describe("public pages (anonymous)", () => {
  test.skip(!supabaseConfigured(), "Supabase not configured (.env.local placeholders)");

  test("landing page renders hero, steps and categories", async ({ page }) => {
    await page.goto("/");
    await expect(
      page.getByRole("heading", { name: /Sell scrap\. Buy scrap\./i })
    ).toBeVisible();
    await expect(page.getByText("How it works")).toBeVisible();
    await expect(page.getByRole("link", { name: /Get started/i }).first()).toBeVisible();
    await expectNoPhoneNumbers(page);
  });

  test("price index shows grade × city ranges", async ({ page }) => {
    await page.goto("/prices");
    await expect(
      page.getByRole("heading", { name: "Scrap price index" })
    ).toBeVisible();
    await expect(page.getByText("Ludhiana").first()).toBeVisible();
    await expect(page.getByText("HMS 1", { exact: false }).first()).toBeVisible();
  });

  test("market browse → listing preview is masked", async ({ page }) => {
    await page.goto("/market/ferrous");
    await expect(page.getByRole("heading", { name: "Ferrous" })).toBeVisible();

    // Open the first listing card.
    const firstCard = page.locator("a[href^='/listing/']").first();
    await expect(firstCard).toBeVisible();
    await firstCard.click();
    await page.waitForURL(/\/listing\//);

    // Masking (§1/§4): identity + contact hidden, sign-in CTA shown.
    await expect(
      page.getByText(/shared after deal confirmation/i)
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: /Sign in to get a quote/i })
    ).toBeVisible();
    const body = await page.locator("body").innerText();
    expect(body).not.toContain("Sai Scrap Solutions");
    expect(body).not.toContain("Bharat Metal Traders");
    await expectNoPhoneNumbers(page);
  });

  test("app routes redirect anonymous visitors to sign-in", async ({ page }) => {
    await page.goto("/app");
    await page.waitForURL(/\/sign-in/);
    await expect(page.getByText(/one-time code/i)).toBeVisible();
  });
});
