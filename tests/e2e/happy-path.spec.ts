import { test, expect, type Page } from "@playwright/test";
import { DEMO, otpConfigured, signIn, supabaseConfigured } from "./helpers";

/**
 * §12 M7 happy path: listing → quote → accept (deal) → advance → pickup →
 * transit → delivery → weighbridge → QC → settle → closed, driven through
 * the real UI by seller, buyer and the admin deal desk.
 *
 * Uses the seeded, KYC-verified demo accounts (Supabase test numbers with a
 * fixed OTP — see README → Testing). Each run creates a fresh listing so the
 * test is repeatable.
 */
test.describe.serial("deal happy path", () => {
  test.skip(
    !supabaseConfigured() || !otpConfigured(),
    "Needs configured Supabase + E2E_TEST_OTP test numbers"
  );

  const marker = `E2E-${Date.now()}`;
  let dealUrl = "";

  async function openLatestDeal(page: Page) {
    await page.goto("/app/deals");
    await page.locator("a[href^='/app/deals/']").first().click();
    await page.waitForURL(/\/app\/deals\//);
  }

  test("seller lists material", async ({ page }) => {
    await signIn(page, DEMO.sellerPhone);
    await page.goto("/app/listings/new");
    await page.getByText("Select grade").click();
    await page.getByRole("option", { name: /Rail Scrap/ }).click();
    await page.getByLabel(/Quantity/).fill("50");
    await page.getByLabel(/Expected price/).fill("38500");
    await page.getByLabel("City", { exact: true }).fill("Mandi Gobindgarh");
    await page.getByLabel("Description").fill(`Uncut R65 rails. ${marker}`);
    // Listing photos are required — set the (hidden) input directly.
    await page
      .locator("input[type='file']")
      .setInputFiles({
        name: "rail.jpg",
        mimeType: "image/jpeg",
        buffer: Buffer.from(
          "/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/wAALCAABAAEBAREA/8QAFAABAAAAAAAAAAAAAAAAAAAACf/EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAD8AKp//2Q==",
          "base64"
        ),
      });
    await expect(page.locator("img").first()).toBeVisible({ timeout: 20_000 });
    await page.getByRole("button", { name: "Create listing" }).click();
    await page.waitForURL(/\/app\/listings$/);
    await expect(page.getByText("Rail Scrap").first()).toBeVisible();
  });

  test("buyer requests a quote on the listing", async ({ page }) => {
    await signIn(page, DEMO.buyerPhone);
    await page.goto("/market/ferrous/rail-scrap");
    await page.locator("a[href^='/listing/']").first().click();
    await page.getByRole("link", { name: /Request a quote/i }).click();
    await page.waitForURL(/\/app\/quotes\/new/);
    await page.getByLabel(/Your price/).fill("38000");
    await page.getByRole("button", { name: "Send quote" }).click();
    await page.waitForURL(/\/app\/quotes\//);
    await expect(page.getByText("Open").first()).toBeVisible();
  });

  test("seller accepts → deal room opens with escrow ref", async ({ page }) => {
    await signIn(page, DEMO.sellerPhone);
    await page.goto("/app/quotes");
    await page.locator("a[href^='/app/quotes/']").first().click();
    await page.getByRole("button", { name: /Accept & open deal/i }).click();
    await page.waitForURL(/\/app\/deals\//);
    dealUrl = new URL(page.url()).pathname;
    await expect(page.getByText("Advance pending").first()).toBeVisible();
    await expect(page.getByText(/SSVA-/)).toBeVisible();
    // §4: contacts still masked before advance.
    await expect(page.getByText(/unlock once the advance/i)).toBeVisible();
  });

  test("admin records the buyer advance", async ({ page }) => {
    await signIn(page, DEMO.adminPhone);
    await page.goto("/admin/deals");
    await page.locator("a[href^='/admin/deals/']").first().click();
    await page.getByRole("button", { name: "Record advance" }).click();
    await expect(page.getByText("Advance paid").first()).toBeVisible();
  });

  test("seller schedules pickup and dispatches", async ({ page }) => {
    await signIn(page, DEMO.sellerPhone);
    await page.goto(dealUrl);
    await page.getByRole("button", { name: "Schedule pickup" }).click();
    const tomorrow = new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);
    await page.getByLabel("Pickup date").fill(tomorrow);
    await page
      .getByRole("dialog")
      .getByRole("button", { name: "Schedule pickup" })
      .click();
    await expect(page.getByText("Pickup scheduled").first()).toBeVisible();
    await page.getByRole("button", { name: "Mark dispatched" }).click();
    await expect(page.getByText("In transit").first()).toBeVisible();
  });

  test("buyer confirms delivery, weighs and passes QC", async ({ page }) => {
    await signIn(page, DEMO.buyerPhone);
    await page.goto(dealUrl);
    await page.getByRole("button", { name: "Confirm delivery" }).click();
    await expect(page.getByText("Delivered").first()).toBeVisible();

    await page.getByRole("button", { name: /Record weighbridge/i }).click();
    await page.getByLabel(/Actual weight/).fill("49.6");
    await page.locator("#slip").setInputFiles({
      name: "slip.jpg",
      mimeType: "image/jpeg",
      buffer: Buffer.from(
        "/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/wAALCAABAAEBAREA/8QAFAABAAAAAAAAAAAAAAAAAAAACf/EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAD8AKp//2Q==",
        "base64"
      ),
    });
    await page
      .getByRole("dialog")
      .getByRole("button", { name: /Record weighbridge/i })
      .click();
    await expect(page.getByText("QC pending").first()).toBeVisible({
      timeout: 30_000,
    });

    await page.getByRole("button", { name: /Pass quality check/i }).click();
    await page.locator("#qc-photos").setInputFiles([
      {
        name: "qc1.jpg",
        mimeType: "image/jpeg",
        buffer: Buffer.from(
          "/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/wAALCAABAAEBAREA/8QAFAABAAAAAAAAAAAAAAAAAAAACf/EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAD8AKp//2Q==",
          "base64"
        ),
      },
      {
        name: "qc2.jpg",
        mimeType: "image/jpeg",
        buffer: Buffer.from(
          "/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/wAALCAABAAEBAREA/8QAFAABAAAAAAAAAAAAAAAAAAAACf/EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAD8AKp//2Q==",
          "base64"
        ),
      },
    ]);
    await page
      .getByRole("dialog")
      .getByRole("button", { name: /Pass quality check/i })
      .click();
    await expect(page.getByText("Settlement pending").first()).toBeVisible({
      timeout: 30_000,
    });
  });

  test("admin settles → deal closes → buyer rates", async ({ page }) => {
    await signIn(page, DEMO.adminPhone);
    await page.goto(`/admin${dealUrl.replace("/app", "")}`);
    await page.getByRole("button", { name: "Settle & close" }).click();
    await expect(page.getByText("Closed").first()).toBeVisible({ timeout: 30_000 });

    await signIn(page, DEMO.buyerPhone);
    await page.goto(dealUrl);
    await expect(page.getByText("Rate this deal")).toBeVisible();
    await page.getByRole("radio", { name: "5/5" }).click();
    await page.getByRole("button", { name: "Submit rating" }).click();
    await expect(page.getByText("Your rating")).toBeVisible();
  });

  test("chat strips phone numbers (§4)", async ({ page }) => {
    await signIn(page, DEMO.buyerPhone);
    await page.goto(dealUrl);
    await page
      .getByPlaceholder("Type a message…")
      .fill("call me on 9876543210 for the truck");
    await page.getByRole("button", { name: "Send message" }).click();
    await expect(
      page.getByText("[hidden until deal confirmed]").first()
    ).toBeVisible({ timeout: 15_000 });
    const chatText = await page.locator("body").innerText();
    expect(chatText).not.toContain("9876543210");
  });
});
