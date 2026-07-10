import { expect, type Page } from "@playwright/test";

export const DEMO = {
  adminPhone: "+919810000000",
  buyerPhone: "+919810000001", // Shakti Steels Ludhiana (mill, buyer)
  sellerPhone: "+919810000004", // Sai Scrap Solutions (dismantler, seller)
  polyBuyerPhone: "+919810000002", // GreenPoly Recyclers (buyer)
} as const;

export function supabaseConfigured(): boolean {
  return !(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").includes("placeholder");
}

export function otpConfigured(): boolean {
  return Boolean(process.env.E2E_TEST_OTP);
}

/** Phone-OTP sign-in using a Supabase test number with a fixed OTP. */
export async function signIn(page: Page, phone: string): Promise<void> {
  const otp = process.env.E2E_TEST_OTP;
  if (!otp) throw new Error("E2E_TEST_OTP is not set");

  await page.goto("/sign-in");
  const countryCode = phone.slice(0, 3);
  const digits = phone.slice(3);
  await page.getByLabel("Country code").fill(countryCode);
  await page.getByLabel("Phone number").fill(digits);
  await page.getByRole("button", { name: "Send code" }).click();
  await page.getByLabel(/Enter the 6-digit code/).fill(otp);
  await page.getByRole("button", { name: "Verify & sign in" }).click();
  await page.waitForURL(/\/(app|onboarding|admin)/);
}

export async function expectNoPhoneNumbers(page: Page): Promise<void> {
  const text = await page.locator("body").innerText();
  // 10-digit Indian mobile patterns should never appear on public pages
  // (₹ figures use lakh/crore grouping, so 10 consecutive digits = leak).
  expect(text).not.toMatch(/(?<!\d)[6-9]\d{9}(?!\d)/);
}
