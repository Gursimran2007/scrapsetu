import { defineConfig, devices } from "@playwright/test";

/**
 * E2E smoke pack (§12 M7). Requirements:
 *  - a configured Supabase project (real NEXT_PUBLIC_SUPABASE_URL in .env.local)
 *  - `pnpm seed` has been run (demo businesses & listings)
 *  - for authed flows: Supabase test phone numbers configured with a fixed
 *    OTP, exported as E2E_TEST_OTP (see README → Testing).
 */
export default defineConfig({
  testDir: "tests/e2e",
  timeout: 60_000,
  retries: process.env.CI ? 1 : 0,
  use: {
    baseURL: process.env.E2E_BASE_URL ?? "http://localhost:3000",
    trace: "retain-on-failure",
    ...devices["Pixel 7"], // mobile-first (§10): smoke on a phone viewport
  },
  webServer: {
    command: "pnpm dev",
    url: "http://localhost:3000",
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
