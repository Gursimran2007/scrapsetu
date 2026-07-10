import { test, expect } from "@playwright/test";
import { DEMO, otpConfigured, signIn, supabaseConfigured } from "./helpers";

/**
 * §12 M7 dispute path, using the seeded disputed demo deal (GreenPoly ←
 * Coastal Poly, PET flakes, state = disputed): admin resolves with a partial
 * release; the deal moves to settlement and both parties see the outcome.
 * Re-run `pnpm seed` to reset the disputed deal.
 */
test.describe.serial("dispute path", () => {
  test.skip(
    !supabaseConfigured() || !otpConfigured(),
    "Needs configured Supabase + E2E_TEST_OTP test numbers"
  );

  test("buyer sees the frozen dispute banner", async ({ page }) => {
    await signIn(page, DEMO.polyBuyerPhone);
    await page.goto("/app/deals");
    await page.getByText("Disputed").first().click();
    await page.waitForURL(/\/app\/deals\//);
    await expect(page.getByText("Dispute open")).toBeVisible();
    await expect(page.getByText(/settlement is frozen/i)).toBeVisible();
  });

  test("admin resolves with a partial release", async ({ page }) => {
    await signIn(page, DEMO.adminPhone);
    await page.goto("/admin/deals");
    // Disputed column card
    await page
      .locator("a[href^='/admin/deals/']")
      .filter({ hasText: "PET Flakes" })
      .first()
      .click();
    await expect(page.getByText("Resolve dispute")).toBeVisible();
    await page.getByRole("combobox").filter({ hasText: "Release full" }).click();
    await page.getByRole("option", { name: "Release partial" }).click();
    await page.getByLabel(/Revised gross/).fill("1600000");
    await page
      .getByPlaceholder(/Resolution note/)
      .fill("Contamination confirmed at inspection; 10% price reduction agreed. E2E");
    await page.getByRole("button", { name: "Apply resolution" }).click();
    await expect(page.getByText("Settlement pending").first()).toBeVisible({
      timeout: 30_000,
    });
  });

  test("seller sees the resolution on the timeline", async ({ page }) => {
    await signIn(page, "+919810000005");
    await page.goto("/app/deals");
    await page.getByText("Settlement pending").first().click();
    await page.waitForURL(/\/app\/deals\//);
    await expect(page.getByText("Resolved by admin").first()).toBeVisible();
    await expect(page.getByText(/price reduction agreed/i)).toBeVisible();
  });
});
