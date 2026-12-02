import { test, expect, type APIRequestContext } from "@playwright/test";
import { seedApiUser, randomTestIp, type ApiUser } from "../fixtures/api";

// POST /api/v1/billing/change-plan. The refusal paths never reach Stripe, so
// they run against any dev server with ENABLE_TEST_UTILS=1 (the same setup as
// billing-webhooks.spec.ts).
//
// The success path needs a real Stripe TEST-mode subscription and is skipped
// unless STRIPE_LIVE_TESTS=1. To run it:
//   1. Start the server with a sk_test_ STRIPE_SECRET_KEY and all four
//      STRIPE_*_PRICE_ID values from the same Stripe test account.
//   2. In that account create a customer with a default test card
//      (pm_card_visa) and a Pro monthly subscription; pass them as
//      STRIPE_LIVE_TEST_CUSTOMER_ID and STRIPE_LIVE_TEST_SUBSCRIPTION_ID.
//   3. STRIPE_LIVE_TESTS=1 npx playwright test e2e/api/billing-change-plan.spec.ts
// The test attaches that subscription to a throwaway user, upgrades it to
// Premium, and checks the user row, the audit log and that the same plan is
// then refused.

const DAY = 86_400_000;

async function setSub(
  request: APIRequestContext,
  userId: string,
  set?: Record<string, unknown>,
) {
  const res = await request.post("/api/test-utils/user-subscription", {
    data: { userId, set },
    headers: { "X-Forwarded-For": randomTestIp() },
  });
  expect(res.ok(), await res.text()).toBe(true);
  return res.json();
}

function changePlan(
  request: APIRequestContext,
  user: ApiUser,
  data: unknown = { planKey: "premium-monthly" },
) {
  return request.post("/api/v1/billing/change-plan", {
    headers: user.authHeaders,
    data,
  });
}

test.describe("POST /api/v1/billing/change-plan refusals", () => {
  test("no token is 401", async ({ request }) => {
    const res = await request.post("/api/v1/billing/change-plan", {
      headers: { "X-Forwarded-For": randomTestIp() },
      data: { planKey: "premium-monthly" },
    });
    expect(res.status()).toBe(401);
  });

  test("a bad body is 400", async ({ request }) => {
    const user = await seedApiUser(request);
    for (const data of [{}, { planKey: "gold-monthly" }, { planKey: 3 }, null]) {
      const res = await changePlan(request, user, data);
      expect(res.status(), JSON.stringify(data)).toBe(400);
    }
    const bad = await request.post("/api/v1/billing/change-plan", {
      headers: { ...user.authHeaders, "Content-Type": "application/json" },
      data: "{not json",
    });
    expect(bad.status()).toBe(400);
  });

  test("a free user and a default-trial user must subscribe first", async ({
    request,
  }) => {
    const free = await seedApiUser(request, { planState: "free" });
    const freeRes = await changePlan(request, free);
    expect(freeRes.status()).toBe(409);
    expect((await freeRes.json()).error).toContain("Choose a plan");

    const trial = await seedApiUser(request);
    const trialRes = await changePlan(request, trial);
    expect(trialRes.status()).toBe(409);
    expect((await trialRes.json()).error).toContain("Choose a plan");
  });

  test("an App Store subscriber is told it is managed there", async ({
    request,
  }) => {
    const user = await seedApiUser(request);
    await setSub(request, user.userId, {
      planTier: "pro",
      subscriptionStatus: "active",
      subscriptionProvider: "apple",
      stripeSubscriptionId: null,
      currentPeriodEnd: new Date(Date.now() + 20 * DAY).toISOString(),
    });
    const res = await changePlan(request, user);
    expect(res.status()).toBe(403);
    expect(await res.json()).toMatchObject({
      error: expect.stringContaining("App Store"),
      provider: "apple",
    });
  });

  test("a past_due Stripe subscriber must fix the payment first", async ({
    request,
  }) => {
    const user = await seedApiUser(request);
    await setSub(request, user.userId, {
      planTier: "pro",
      subscriptionStatus: "past_due",
      subscriptionProvider: "stripe",
      stripeSubscriptionId: "sub_local_test_change_plan",
      currentPeriodEnd: new Date(Date.now() + 5 * DAY).toISOString(),
    });
    const res = await changePlan(request, user);
    expect(res.status()).toBe(409);
    expect((await res.json()).error).toContain("Manage Billing");
    // Nothing changed
    const row = await setSub(request, user.userId);
    expect(row.planTier).toBe("pro");
    expect(row.subscriptionStatus).toBe("past_due");
  });
});

test.describe("POST /api/v1/billing/change-plan with real Stripe", () => {
  test.skip(
    !process.env.STRIPE_LIVE_TESTS,
    "needs a Stripe test subscription; see the header of this file",
  );

  test("upgrades Pro monthly to Premium and refuses the same plan", async ({
    request,
  }) => {
    const customerId = process.env.STRIPE_LIVE_TEST_CUSTOMER_ID;
    const subscriptionId = process.env.STRIPE_LIVE_TEST_SUBSCRIPTION_ID;
    test.skip(!customerId || !subscriptionId, "set the two STRIPE_LIVE_TEST_* ids");

    const user = await seedApiUser(request);
    await setSub(request, user.userId, {
      planTier: "pro",
      subscriptionStatus: "active",
      subscriptionProvider: "stripe",
      stripeCustomerId: customerId,
      stripeSubscriptionId: subscriptionId,
    });

    const res = await changePlan(request, user, { planKey: "premium-monthly" });
    expect(res.status(), await res.text()).toBe(200);
    expect(await res.json()).toMatchObject({
      ok: true,
      planTier: "premium",
      direction: "upgrade",
    });
    const row = await setSub(request, user.userId);
    expect(row.planTier).toBe("premium");
    expect(row.auditActions).toContain("billing.plan_changed");

    const again = await changePlan(request, user, { planKey: "premium-monthly" });
    expect(again.status()).toBe(409);
    expect((await again.json()).error).toContain("already on this plan");
  });
});
