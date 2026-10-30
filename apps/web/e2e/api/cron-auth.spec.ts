import { test, expect } from "@playwright/test";

// Cron routes must fail closed. CRON_SECRET is unset in local dev, where the
// old check compared the header against "Bearer undefined" and ran the job.
const CRON_ROUTES = [
  "/api/cron/recurring-transactions",
  "/api/cron/bill-reminders",
  "/api/cron/trial-expiry-reminders",
];

for (const route of CRON_ROUTES) {
  test.describe(route, () => {
    test("rejects a request without an Authorization header", async ({
      request,
    }) => {
      const res = await request.get(route);

      expect(res.status()).toBe(401);
    });

    test('rejects "Bearer undefined"', async ({ request }) => {
      const res = await request.get(route, {
        headers: { Authorization: "Bearer undefined" },
      });

      expect(res.status()).toBe(401);
    });
  });
}
