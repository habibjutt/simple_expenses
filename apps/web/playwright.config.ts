import { defineConfig, devices } from "@playwright/test";
import path from "path";

/**
 * See https://playwright.dev/docs/test-configuration.
 *
 * Auth credentials for the test user:
 *   TEST_USER_EMAIL    (defaults to habibjutt868@gmail.com)
 *   TEST_USER_PASSWORD (defaults to 12345678)
 */

const authFile = path.join(__dirname, "playwright/.auth/user.json");

// Point the tests at an already-running dev server on another port with
// PLAYWRIGHT_BASE_URL (e.g. http://localhost:3002); otherwise one is started on 3000.
// A server you start yourself needs ENABLE_TEST_UTILS=1 (put it in
// apps/web/.env.local), or the /api/test-utils routes the tests use answer 404.
const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:3000";

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: "html",
  use: {
    baseURL,
    trace: "on-first-retry",
  },

  projects: [
    // 1. Authenticate once and persist session state to disk.
    {
      name: "setup",
      testMatch: /auth\.setup\.ts/,
      use: { ...devices["Desktop Chrome"] },
    },

    // 2. Auth flow tests — must start unauthenticated, no stored session.
    {
      name: "auth-flows",
      testMatch: /auth\.spec\.ts/,
      use: { ...devices["Desktop Chrome"] },
    },

    // 4. Billing boundary logic tests — creates its own fresh account, no stored session.
    {
      name: "billing",
      testMatch: /billing\.spec\.ts/,
      use: {
        ...devices["Desktop Chrome"],
        // Force en-US locale so date.toLocaleDateString() in the browser matches
        // the en-US format used in the test helpers (M/D/YYYY).
        locale: "en-US",
        // Pin the browser to UTC so the billing-cycle boundaries the assertions
        // expect don't depend on the machine's time zone. (Picked dates no longer
        // shift by a day in UTC+ zones; the transaction-date project covers that.)
        timezoneId: "UTC",
      },
    },

    // 3. All other tests — reuse the saved session so login is skipped.
    {
      name: "chromium",
      testMatch: [/ui-consistency\.spec\.ts/, /blog\.spec\.ts/],
      use: {
        ...devices["Desktop Chrome"],
        storageState: authFile,
      },
      dependencies: ["setup"],
    },

    // 5. REST API (v1) tests — no browser; each test seeds its own user and
    //    authenticates with a bearer token (see e2e/fixtures/api.ts).
    {
      name: "api",
      testMatch: /api\/.*\.spec\.ts/,
    },

    // 6. Transaction date tests — create their own account, no stored session.
    //    Run in a UTC+ time zone, where local midnight is still the previous
    //    day in UTC, so a date converted with toISOString() lands a day early.
    {
      name: "transaction-date",
      testMatch: /transaction-date\.spec\.ts/,
      use: {
        ...devices["Desktop Chrome"],
        timezoneId: "Asia/Dubai",
      },
    },
  ],

  webServer: {
    command: "npm run dev",
    url: baseURL,
    reuseExistingServer: !process.env.CI,
    timeout: 120 * 1000,
    // Turns on the /api/test-utils routes (see app/api/test-utils/guard.ts).
    env: { ENABLE_TEST_UTILS: "1" },
  },
});
