import {
  test,
  expect,
  type APIRequestContext,
  type APIResponse,
} from "@playwright/test";
import Stripe from "stripe";
import { seedApiUser, randomTestIp, type ApiUser } from "../fixtures/api";
import {
  MAILPIT_URL,
  emailTestsSkipReason,
  waitForEmails,
  countEmailsAfterSettling,
} from "../fixtures/mailpit";

// Tests that make the server send email (the reminder cron, the Stripe
// cancellation and activation emails) only run with MAILPIT_URL set, against a
// server that delivers to Mailpit: a server on Resend would send real mail.
//
// Billing rules for the RevenueCat and Stripe webhooks, the checkout guard and
// the trial-reminder cron. Nothing here calls Stripe: the Stripe events are
// signed locally and use data that needs no lookups, and no test reaches a
// path that creates a checkout session for real.
//
// The server needs these secrets. They are local test values; the defaults
// below are what to start a throwaway server with:
//
//   STRIPE_WEBHOOK_SECRET=whsec_local_test_billing_webhooks
//   REVENUECAT_WEBHOOK_SECRET=local-test-revenuecat-secret
//   CRON_SECRET=local-test-cron-secret
//   STRIPE_PRO_MONTHLY_PRICE_ID=price_local_test_billing
//   ENABLE_TEST_UTILS=1
//
// Override on the test side with BILLING_TEST_STRIPE_WEBHOOK_SECRET,
// BILLING_TEST_REVENUECAT_SECRET, BILLING_TEST_CRON_SECRET and
// BILLING_TEST_PRICE_ID. If the server rejects them the whole file skips.

const STRIPE_SECRET =
  process.env.BILLING_TEST_STRIPE_WEBHOOK_SECRET ??
  "whsec_local_test_billing_webhooks";
const RC_SECRET =
  process.env.BILLING_TEST_REVENUECAT_SECRET ?? "local-test-revenuecat-secret";
const CRON_SECRET =
  process.env.BILLING_TEST_CRON_SECRET ?? "local-test-cron-secret";
const PRICE_ID =
  process.env.BILLING_TEST_PRICE_ID ?? "price_local_test_billing";

const DAY = 86_400_000;
const stripe = new Stripe("sk_test_unused_no_network_calls");

type Row = {
  planTier: string;
  subscriptionStatus: string | null;
  subscriptionProvider: string | null;
  stripeSubscriptionId: string | null;
  subscriptionCancelAtPeriodEnd: boolean;
  trialEndsAt: string | null;
  currentPeriodEnd: string | null;
  lastTrialReminderAt: string | null;
  doubleSubscriptionAudits: number;
  activePaidProvider: string | null;
  auditActions: string[];
};

async function userRow(
  request: APIRequestContext,
  userId: string,
  set?: Record<string, unknown>,
): Promise<Row> {
  const res = await request.post("/api/test-utils/user-subscription", {
    data: { userId, set },
    headers: { "X-Forwarded-For": randomTestIp() },
  });
  expect(res.ok(), await res.text()).toBe(true);
  return res.json();
}

function iso(offsetMs: number) {
  return new Date(Date.now() + offsetMs).toISOString();
}

async function rcEvent(
  request: APIRequestContext,
  userId: string,
  type: string,
  fields: Record<string, unknown> = {},
): Promise<APIResponse> {
  return request.post("/api/webhooks/revenuecat", {
    headers: {
      Authorization: `Bearer ${RC_SECRET}`,
      "X-Forwarded-For": randomTestIp(),
    },
    data: {
      api_version: "1.0",
      event: {
        type,
        app_user_id: userId,
        original_app_user_id: userId,
        product_id: "pro_monthly",
        entitlement_ids: ["pro"],
        period_type: "NORMAL",
        purchased_at_ms: Date.now(),
        expiration_at_ms: Date.now() + 30 * DAY,
        store: "APP_STORE",
        environment: "PRODUCTION",
        ...fields,
      },
    },
  });
}

async function stripeEvent(
  request: APIRequestContext,
  type: string,
  subscription: Record<string, unknown>,
): Promise<APIResponse> {
  const payload = JSON.stringify({
    id: `evt_test_${Math.random().toString(36).slice(2)}`,
    object: "event",
    type,
    data: { object: { object: "subscription", ...subscription } },
  });
  const signature = stripe.webhooks.generateTestHeaderString({
    payload,
    secret: STRIPE_SECRET,
  });
  return request.post("/api/webhooks/stripe", {
    headers: {
      "Content-Type": "application/json",
      "Stripe-Signature": signature,
      "X-Forwarded-For": randomTestIp(),
    },
    data: payload,
  });
}

async function subscription(request: APIRequestContext, user: ApiUser) {
  const res = await request.get("/api/v1/billing/subscription", {
    headers: user.authHeaders,
  });
  expect(res.status()).toBe(200);
  return res.json();
}

async function checkout(request: APIRequestContext, user: ApiUser) {
  return request.post("/api/v1/billing/checkout", {
    headers: user.authHeaders,
    data: { priceId: PRICE_ID },
  });
}

let configured = true;
test.beforeAll(async ({ request }) => {
  const res = await request.post("/api/webhooks/revenuecat", {
    headers: {
      Authorization: `Bearer ${RC_SECRET}`,
      "X-Forwarded-For": randomTestIp(),
    },
    data: { api_version: "1.0", event: { type: "TEST", app_user_id: "" } },
  });
  configured = res.ok();
});
test.beforeEach(() => {
  test.skip(
    !configured,
    "server lacks the local test REVENUECAT_WEBHOOK_SECRET (see the header of this file)",
  );
});

test.describe("RevenueCat events only touch store subscriptions", () => {
  test("expiration, cancellation, pause and billing issue leave a Stripe subscriber alone", async ({
    request,
  }) => {
    const user = await seedApiUser(request, { planState: "pro" });
    const before = await userRow(request, user.userId);
    expect(before).toMatchObject({
      subscriptionProvider: "stripe",
      subscriptionStatus: "active",
      planTier: "pro",
    });

    for (const [type, fields] of [
      ["EXPIRATION", {}],
      ["CANCELLATION", { expiration_at_ms: Date.now() - DAY }],
      ["CANCELLATION", { expiration_at_ms: Date.now() + DAY }],
      ["SUBSCRIPTION_PAUSED", {}],
      ["BILLING_ISSUE", {}],
    ] as const) {
      const res = await rcEvent(request, user.userId, type, fields);
      expect(res.status(), type).toBe(200);
    }

    expect(await userRow(request, user.userId)).toEqual(before);
  });

  test("an expiration for a user with no provider changes nothing", async ({
    request,
  }) => {
    const user = await seedApiUser(request);
    const before = await userRow(request, user.userId);
    expect((await rcEvent(request, user.userId, "EXPIRATION")).status()).toBe(
      200,
    );
    expect(await userRow(request, user.userId)).toEqual(before);
  });

  test("expiration downgrades an App Store subscriber", async ({ request }) => {
    const user = await seedApiUser(request);
    await rcEvent(request, user.userId, "INITIAL_PURCHASE");
    expect(await subscription(request, user)).toMatchObject({
      planTier: "pro",
      status: "active",
      provider: "apple",
    });

    await rcEvent(request, user.userId, "EXPIRATION");
    const row = await userRow(request, user.userId);
    expect(row).toMatchObject({
      subscriptionProvider: null,
      subscriptionStatus: "canceled",
      planTier: "free",
    });
  });

  test("pause downgrades a Google Play subscriber", async ({ request }) => {
    const user = await seedApiUser(request);
    await rcEvent(request, user.userId, "INITIAL_PURCHASE", {
      store: "PLAY_STORE",
    });
    expect((await userRow(request, user.userId)).subscriptionProvider).toBe(
      "google",
    );
    await rcEvent(request, user.userId, "SUBSCRIPTION_PAUSED", {
      store: "PLAY_STORE",
    });
    expect(await userRow(request, user.userId)).toMatchObject({
      subscriptionProvider: null,
      planTier: "free",
    });
  });
});

test.describe("Stripe events only touch Stripe subscriptions", () => {
  test("deleted and updated events leave an App Store subscriber alone", async ({
    request,
  }) => {
    const user = await seedApiUser(request);
    await rcEvent(request, user.userId, "INITIAL_PURCHASE");
    const before = await userRow(request, user.userId);

    for (const type of [
      "customer.subscription.deleted",
      "customer.subscription.updated",
    ]) {
      const res = await stripeEvent(request, type, {
        id: "sub_other_provider",
        customer: "cus_other_provider",
        status: type.endsWith("deleted") ? "canceled" : "active",
        metadata: { userId: user.userId },
        items: { data: [] },
      });
      expect(res.status(), type).toBe(200);
    }

    // The live Stripe update is noted for support, nothing else changes
    expect(await userRow(request, user.userId)).toEqual({
      ...before,
      doubleSubscriptionAudits: 1,
      auditActions: expect.any(Array),
    });
  });

  test("deleted ends the Stripe subscription it names", async ({ request }) => {
    test.skip(!MAILPIT_URL, emailTestsSkipReason);
    const user = await seedApiUser(request, { planState: "pro" });
    const { stripeSubscriptionId } = await userRow(request, user.userId);

    const res = await stripeEvent(request, "customer.subscription.deleted", {
      id: stripeSubscriptionId,
      customer: "cus_test",
      status: "canceled",
      metadata: { userId: user.userId },
    });
    expect(res.status()).toBe(200);
    expect(await userRow(request, user.userId)).toMatchObject({
      stripeSubscriptionId: null,
      subscriptionStatus: "canceled",
    });
  });

  test("deleted for an older subscription leaves the current one alone", async ({
    request,
  }) => {
    const user = await seedApiUser(request, { planState: "pro" });
    const before = await userRow(request, user.userId);

    const res = await stripeEvent(request, "customer.subscription.deleted", {
      id: "sub_an_older_one",
      customer: "cus_test",
      status: "canceled",
      metadata: { userId: user.userId },
    });
    expect(res.status()).toBe(200);
    expect(await userRow(request, user.userId)).toEqual(before);
  });

  test("a user with no provider and a different subscription is left alone", async ({
    request,
  }) => {
    test.skip(!MAILPIT_URL, emailTestsSkipReason);
    const user = await seedApiUser(request);
    await userRow(request, user.userId, {
      stripeSubscriptionId: "sub_stored",
      subscriptionStatus: "active",
    });
    const before = await userRow(request, user.userId);

    await stripeEvent(request, "customer.subscription.deleted", {
      id: "sub_different",
      customer: "cus_test",
      status: "canceled",
      metadata: { userId: user.userId },
    });
    expect(await userRow(request, user.userId)).toEqual(before);

    // The subscription they do have, with no provider recorded, does end
    await stripeEvent(request, "customer.subscription.deleted", {
      id: "sub_stored",
      customer: "cus_test",
      status: "canceled",
      metadata: { userId: user.userId },
    });
    expect(await userRow(request, user.userId)).toMatchObject({
      stripeSubscriptionId: null,
      subscriptionStatus: "canceled",
    });
  });
});

test.describe("RevenueCat plan tiers", () => {
  test("entitlements and product ids decide Pro or Premium", async ({
    request,
  }) => {
    const cases: Array<[string, Record<string, unknown>, string]> = [
      [
        "premium entitlement",
        {
          entitlement_ids: ["Simple Expenses Pro", "Simple Expenses Premium"],
          product_id: "premium_monthly",
        },
        "premium",
      ],
      [
        "premium entitlement only",
        { entitlement_ids: ["Simple Expenses Premium"] },
        "premium",
      ],
      ["pro entitlement", { entitlement_ids: ["Simple Expenses Pro"] }, "pro"],
      [
        "unknown entitlement",
        { entitlement_ids: ["something_new"], product_id: "premium_monthly" },
        "pro",
      ],
      [
        "no entitlements, premium product",
        { entitlement_ids: null, product_id: "fixpenses_premium_yearly" },
        "premium",
      ],
      [
        "no entitlements, pro product",
        { entitlement_ids: [], product_id: "fixpenses_pro_monthly" },
        "pro",
      ],
      [
        "no entitlements, unknown product",
        { entitlement_ids: null, product_id: "mystery" },
        "pro",
      ],
    ];
    for (const [name, fields, expected] of cases) {
      const user = await seedApiUser(request);
      await rcEvent(request, user.userId, "INITIAL_PURCHASE", fields);
      expect((await userRow(request, user.userId)).planTier, name).toBe(
        expected,
      );
    }
  });

  test("PRODUCT_CHANGE moves between Pro and Premium", async ({ request }) => {
    const user = await seedApiUser(request);
    await rcEvent(request, user.userId, "INITIAL_PURCHASE", {
      entitlement_ids: ["Simple Expenses Pro"],
      product_id: "pro_monthly",
    });
    expect((await userRow(request, user.userId)).planTier).toBe("pro");

    await rcEvent(request, user.userId, "PRODUCT_CHANGE", {
      entitlement_ids: ["Simple Expenses Pro", "Simple Expenses Premium"],
      product_id: "pro_monthly",
      new_product_id: "premium_monthly",
    });
    expect(await userRow(request, user.userId)).toMatchObject({
      planTier: "premium",
      subscriptionProvider: "apple",
      subscriptionStatus: "active",
    });

    await rcEvent(request, user.userId, "PRODUCT_CHANGE", {
      entitlement_ids: ["Simple Expenses Pro"],
      product_id: "premium_monthly",
      new_product_id: "pro_monthly",
    });
    expect((await userRow(request, user.userId)).planTier).toBe("pro");
  });

  test("a Premium store user can export CSV, a Pro one cannot", async ({
    request,
  }) => {
    const premium = await seedApiUser(request);
    await rcEvent(request, premium.userId, "INITIAL_PURCHASE", {
      entitlement_ids: ["Simple Expenses Pro", "Simple Expenses Premium"],
      product_id: "premium_yearly",
    });
    const ok = await request.get("/api/v1/transactions/export", {
      headers: premium.authHeaders,
    });
    expect(ok.status()).toBe(200);

    const pro = await seedApiUser(request);
    await rcEvent(request, pro.userId, "INITIAL_PURCHASE", {
      entitlement_ids: ["Simple Expenses Pro"],
    });
    const denied = await request.get("/api/v1/transactions/export", {
      headers: pro.authHeaders,
    });
    expect(denied.status()).toBe(403);
  });
});

test.describe("store trials, grace period and cancellation", () => {
  test("a store trial reports the real days left and Pro limits", async ({
    request,
  }) => {
    const user = await seedApiUser(request);
    const expiresAt = Date.now() + 5 * DAY - 3_600_000; // 4.96 days: rounds up to 5
    await rcEvent(request, user.userId, "INITIAL_PURCHASE", {
      period_type: "TRIAL",
      expiration_at_ms: expiresAt,
    });

    const row = await userRow(request, user.userId);
    expect(row).toMatchObject({
      subscriptionStatus: "trialing",
      subscriptionProvider: "apple",
      planTier: "pro",
    });
    expect(new Date(row.trialEndsAt!).getTime()).toBe(expiresAt);

    expect(await subscription(request, user)).toMatchObject({
      planTier: "pro",
      status: "trialing",
      trialDaysRemaining: 5,
      provider: "apple",
      cancelAtPeriodEnd: false,
    });

    // The trial converting to a paid period
    await rcEvent(request, user.userId, "RENEWAL");
    expect(await subscription(request, user)).toMatchObject({
      planTier: "pro",
      status: "active",
      trialDaysRemaining: null,
    });
  });

  test("the default 14-day trial is unchanged", async ({ request }) => {
    const user = await seedApiUser(request);
    const body = await subscription(request, user);
    expect(body).toMatchObject({
      planTier: "trial",
      status: "trialing",
      provider: null,
      cancelAtPeriodEnd: false,
    });
    expect(body.trialDaysRemaining).toBeGreaterThanOrEqual(13);
    expect(body.trialDaysRemaining).toBeLessThanOrEqual(14);
  });

  test("a billing issue keeps the tier until expiration", async ({
    request,
  }) => {
    const user = await seedApiUser(request);
    await rcEvent(request, user.userId, "INITIAL_PURCHASE", {
      store: "PLAY_STORE",
    });

    await rcEvent(request, user.userId, "BILLING_ISSUE", {
      store: "PLAY_STORE",
    });
    expect(await subscription(request, user)).toMatchObject({
      planTier: "pro",
      status: "past_due",
      provider: "google",
    });

    // The store recovered the payment
    await rcEvent(request, user.userId, "RENEWAL", { store: "PLAY_STORE" });
    expect(await subscription(request, user)).toMatchObject({
      planTier: "pro",
      status: "active",
    });

    await rcEvent(request, user.userId, "BILLING_ISSUE", {
      store: "PLAY_STORE",
    });
    await rcEvent(request, user.userId, "EXPIRATION", { store: "PLAY_STORE" });
    expect(await userRow(request, user.userId)).toMatchObject({
      subscriptionProvider: null,
      planTier: "free",
      subscriptionStatus: "canceled",
    });
  });

  test("cancellation flags the period end, uncancellation clears it", async ({
    request,
  }) => {
    const user = await seedApiUser(request);
    await rcEvent(request, user.userId, "INITIAL_PURCHASE");

    await rcEvent(request, user.userId, "CANCELLATION", {
      cancel_reason: "UNSUBSCRIBE",
    });
    expect(await subscription(request, user)).toMatchObject({
      planTier: "pro",
      status: "active",
      provider: "apple",
      cancelAtPeriodEnd: true,
    });

    await rcEvent(request, user.userId, "UNCANCELLATION");
    expect(await subscription(request, user)).toMatchObject({
      status: "active",
      cancelAtPeriodEnd: false,
    });

    // Cancelled, then the period runs out
    await rcEvent(request, user.userId, "CANCELLATION");
    await rcEvent(request, user.userId, "EXPIRATION");
    expect(await userRow(request, user.userId)).toMatchObject({
      subscriptionProvider: null,
      planTier: "free",
      subscriptionCancelAtPeriodEnd: false,
    });
  });

  test("cancelling a store trial keeps it a trial", async ({ request }) => {
    const user = await seedApiUser(request);
    await rcEvent(request, user.userId, "INITIAL_PURCHASE", {
      period_type: "TRIAL",
      expiration_at_ms: Date.now() + 3 * DAY,
    });
    await rcEvent(request, user.userId, "CANCELLATION", {
      period_type: "TRIAL",
      expiration_at_ms: Date.now() + 3 * DAY,
    });
    expect(await subscription(request, user)).toMatchObject({
      status: "trialing",
      trialDaysRemaining: 3,
      cancelAtPeriodEnd: true,
    });
  });
});

test.describe("checkout is refused while a paid subscription is active", () => {
  test("App Store, Google Play and Stripe subscribers get a 409", async ({
    request,
  }) => {
    const apple = await seedApiUser(request);
    await rcEvent(request, apple.userId, "INITIAL_PURCHASE");
    const appleRes = await checkout(request, apple);
    expect(appleRes.status()).toBe(409);
    expect(await appleRes.json()).toMatchObject({
      error: expect.stringContaining("App Store"),
      provider: "apple",
    });

    // In the billing-retry grace period they still have a subscription
    const google = await seedApiUser(request);
    await rcEvent(request, google.userId, "INITIAL_PURCHASE", {
      store: "PLAY_STORE",
      period_type: "TRIAL",
    });
    await rcEvent(request, google.userId, "BILLING_ISSUE", {
      store: "PLAY_STORE",
    });
    const googleRes = await checkout(request, google);
    expect(googleRes.status()).toBe(409);
    expect(await googleRes.json()).toMatchObject({
      error: expect.stringContaining("Google Play"),
    });

    const stripeUser = await seedApiUser(request, { planState: "pro" });
    const stripeRes = await checkout(request, stripeUser);
    expect(stripeRes.status()).toBe(409);
    expect(await stripeRes.json()).toMatchObject({ provider: "stripe" });
  });
});

test.describe("trial-expiry reminders", () => {
  const cron = (request: APIRequestContext) =>
    request.get("/api/cron/trial-expiry-reminders", {
      headers: {
        Authorization: `Bearer ${CRON_SECRET}`,
        "X-Forwarded-For": randomTestIp(),
      },
    });

  test("the default trial is reminded once, store trials never", async ({
    request,
  }) => {
    test.skip(!MAILPIT_URL, emailTestsSkipReason);
    const probe = await cron(request);
    test.skip(
      probe.status() === 401,
      "server lacks the local test CRON_SECRET (see the header of this file)",
    );
    expect(probe.status()).toBe(200);

    // createdAt + 14 days: ends in 2 days / in 8 days / ended 6 days ago
    const endsSoon = await seedApiUser(request);
    await userRow(request, endsSoon.userId, { createdAt: iso(-12 * DAY) });
    const endsLater = await seedApiUser(request);
    await userRow(request, endsLater.userId, { createdAt: iso(-6 * DAY) });
    const ended = await seedApiUser(request);
    await userRow(request, ended.userId, { createdAt: iso(-20 * DAY) });

    // A Stripe trial that will be cancelled is reminded; one that converts on
    // its own isn't; a store trial is left to the store
    const stripeCancelling = await seedApiUser(request);
    await userRow(request, stripeCancelling.userId, {
      subscriptionProvider: "stripe",
      stripeSubscriptionId: "sub_trial_cancelling",
      subscriptionStatus: "trialing",
      subscriptionCancelAtPeriodEnd: true,
      trialEndsAt: iso(2 * DAY),
    });
    const stripeConverting = await seedApiUser(request);
    await userRow(request, stripeConverting.userId, {
      subscriptionProvider: "stripe",
      stripeSubscriptionId: "sub_trial_converting",
      subscriptionStatus: "trialing",
      trialEndsAt: iso(2 * DAY),
    });
    const storeTrial = await seedApiUser(request);
    await rcEvent(request, storeTrial.userId, "INITIAL_PURCHASE", {
      period_type: "TRIAL",
      expiration_at_ms: Date.now() + 2 * DAY,
    });

    const first = await cron(request);
    expect(first.status()).toBe(200);

    const [soonMail] = await waitForEmails(request, endsSoon.email, 1);
    expect(soonMail.Subject).toMatch(/free trial ends in/);
    await waitForEmails(request, stripeCancelling.email, 1);
    const soonRow = await userRow(request, endsSoon.userId);
    expect(soonRow.lastTrialReminderAt).not.toBeNull();
    for (const user of [endsLater, ended, stripeConverting, storeTrial]) {
      expect(await countEmailsAfterSettling(request, user.email)).toBe(0);
      expect(
        (await userRow(request, user.userId)).lastTrialReminderAt,
      ).toBeNull();
    }

    // A second run doesn't send again
    const second = await cron(request);
    expect(second.status()).toBe(200);
    expect(await countEmailsAfterSettling(request, endsSoon.email)).toBe(1);
    expect(
      await countEmailsAfterSettling(request, stripeCancelling.email),
    ).toBe(1);
    expect((await userRow(request, endsSoon.userId)).lastTrialReminderAt).toBe(
      soonRow.lastTrialReminderAt,
    );
  });
});

const BAD_BODIES = [
  "not json",
  "{}",
  "null",
  "[]",
  '"str"',
  '{"event":null}',
  '{"event":{}}',
  '{"event":{"type":"RENEWAL"}}',
  '{"event":{"type":"RENEWAL","app_user_id":123}}',
  '{"event":{"type":7,"app_user_id":"x"}}',
  '{"event":{"type":"RENEWAL","app_user_id":"x","expiration_at_ms":"abc"}}',
];

test.describe("RevenueCat webhook input", () => {
  test("a malformed body is a 400, never a 500", async ({ request }) => {
    for (const body of BAD_BODIES) {
      const res = await request.post("/api/webhooks/revenuecat", {
        headers: {
          Authorization: `Bearer ${RC_SECRET}`,
          "Content-Type": "application/json",
          "X-Forwarded-For": randomTestIp(),
        },
        data: body,
      });
      expect(res.status(), body).toBe(400);
    }
  });

  test("a bad expiry on a purchase changes nothing", async ({ request }) => {
    const user = await seedApiUser(request);
    const before = await userRow(request, user.userId);
    for (const bad of ["abc", {}, [], true]) {
      const res = await rcEvent(request, user.userId, "INITIAL_PURCHASE", {
        expiration_at_ms: bad,
      });
      expect(res.status(), JSON.stringify(bad)).toBe(400);
    }
    expect(await userRow(request, user.userId)).toEqual(before);
  });

  test("a wrong secret is a 401", async ({ request }) => {
    const res = await request.post("/api/webhooks/revenuecat", {
      headers: {
        Authorization: "Bearer wrong",
        "X-Forwarded-For": randomTestIp(),
      },
      data: {},
    });
    expect(res.status()).toBe(401);
  });
});

test.describe("RevenueCat grants need a future end", () => {
  test("past, missing and non-renewing grants change nothing", async ({
    request,
  }) => {
    const user = await seedApiUser(request);
    const before = await userRow(request, user.userId);

    for (const [type, fields] of [
      ["INITIAL_PURCHASE", { expiration_at_ms: Date.now() - DAY }],
      ["INITIAL_PURCHASE", { expiration_at_ms: null }],
      ["RENEWAL", { expiration_at_ms: Date.now() - 1000 }],
      ["NON_RENEWING_PURCHASE", {}],
      [
        "NON_RENEWING_PURCHASE",
        { expiration_at_ms: null, store: "PROMOTIONAL" },
      ],
    ] as const) {
      const res = await rcEvent(request, user.userId, type, fields);
      expect(res.status(), type).toBe(200);
    }
    expect(await userRow(request, user.userId)).toEqual(before);
  });

  test("a delayed renewal after expiration doesn't bring the plan back", async ({
    request,
  }) => {
    const user = await seedApiUser(request);
    await rcEvent(request, user.userId, "INITIAL_PURCHASE");
    await rcEvent(request, user.userId, "EXPIRATION");
    await rcEvent(request, user.userId, "RENEWAL", {
      expiration_at_ms: Date.now() - 1000,
    });
    expect(await userRow(request, user.userId)).toMatchObject({
      subscriptionProvider: null,
      planTier: "free",
    });
  });

  test("a store subscription whose expiration never arrived lapses", async ({
    request,
  }) => {
    const user = await seedApiUser(request);
    await rcEvent(request, user.userId, "INITIAL_PURCHASE");

    // 1 day past the period end: still inside the 2 day slack
    await userRow(request, user.userId, { currentPeriodEnd: iso(-1 * DAY) });
    expect(await subscription(request, user)).toMatchObject({
      planTier: "pro",
      status: "active",
    });
    // 3 days past: lapsed
    await userRow(request, user.userId, { currentPeriodEnd: iso(-3 * DAY) });
    expect(await subscription(request, user)).toMatchObject({
      planTier: "free",
      status: "expired",
    });

    // past_due gets the store's billing-retry time: 16 days
    await userRow(request, user.userId, {
      subscriptionStatus: "past_due",
      currentPeriodEnd: iso(-10 * DAY),
    });
    expect(await subscription(request, user)).toMatchObject({
      planTier: "pro",
      status: "past_due",
    });
    await userRow(request, user.userId, { currentPeriodEnd: iso(-17 * DAY) });
    expect(await subscription(request, user)).toMatchObject({
      planTier: "free",
      status: "expired",
    });
  });

  test("a billing issue's grace period end becomes the period end", async ({
    request,
  }) => {
    const user = await seedApiUser(request);
    await rcEvent(request, user.userId, "INITIAL_PURCHASE");
    const graceEnd = Date.now() + 6 * DAY;
    await rcEvent(request, user.userId, "BILLING_ISSUE", {
      grace_period_expiration_at_ms: graceEnd,
    });
    const row = await userRow(request, user.userId);
    expect(row.subscriptionStatus).toBe("past_due");
    expect(new Date(row.currentPeriodEnd!).getTime()).toBe(graceEnd);
  });
});

test.describe("RevenueCat stores", () => {
  test("only the store the subscription is with can end it", async ({
    request,
  }) => {
    const user = await seedApiUser(request);
    await rcEvent(request, user.userId, "INITIAL_PURCHASE"); // App Store
    const before = await userRow(request, user.userId);

    for (const type of [
      "EXPIRATION",
      "SUBSCRIPTION_PAUSED",
      "BILLING_ISSUE",
      "CANCELLATION",
    ]) {
      await rcEvent(request, user.userId, type, {
        store: "PLAY_STORE",
        expiration_at_ms: Date.now() - DAY,
      });
    }
    expect(await userRow(request, user.userId)).toEqual(before);

    await rcEvent(request, user.userId, "EXPIRATION", {
      store: "MAC_APP_STORE",
    });
    expect(await userRow(request, user.userId)).toMatchObject({
      subscriptionProvider: null,
      planTier: "free",
    });
  });

  test("the Mac App Store counts as Apple", async ({ request }) => {
    const user = await seedApiUser(request);
    await rcEvent(request, user.userId, "INITIAL_PURCHASE", {
      store: "MAC_APP_STORE",
    });
    expect((await userRow(request, user.userId)).subscriptionProvider).toBe(
      "apple",
    );
  });

  test("events from stores we don't sell on are ignored", async ({
    request,
  }) => {
    const user = await seedApiUser(request);
    const before = await userRow(request, user.userId);
    for (const store of [
      "STRIPE",
      "RC_BILLING",
      "PROMOTIONAL",
      "AMAZON",
      "SOMEWHERE_NEW",
    ]) {
      const res = await rcEvent(request, user.userId, "INITIAL_PURCHASE", {
        store,
      });
      expect(res.status(), store).toBe(200);
    }
    expect(await userRow(request, user.userId)).toEqual(before);
  });
});

test.describe("first active provider wins", () => {
  test("a store purchase doesn't overwrite a live Stripe subscription", async ({
    request,
  }) => {
    const user = await seedApiUser(request, { planState: "premium" });
    const before = await userRow(request, user.userId);

    const res = await rcEvent(request, user.userId, "INITIAL_PURCHASE", {
      product_id: "pro_yearly",
    });
    expect(res.status()).toBe(200);
    expect(await userRow(request, user.userId)).toEqual({
      ...before,
      doubleSubscriptionAudits: 1,
      auditActions: expect.any(Array),
    });
  });

  test("a Stripe subscription going live doesn't take over a live store one", async ({
    request,
  }) => {
    const user = await seedApiUser(request);
    await rcEvent(request, user.userId, "INITIAL_PURCHASE");
    const before = await userRow(request, user.userId);

    for (const type of [
      "customer.subscription.created",
      "customer.subscription.updated",
    ]) {
      const res = await stripeEvent(request, type, {
        id: "sub_second_provider",
        customer: "cus_second",
        status: "active",
        metadata: { userId: user.userId },
        items: { data: [] },
      });
      expect(res.status(), type).toBe(200);
    }
    expect(await userRow(request, user.userId)).toEqual({
      ...before,
      doubleSubscriptionAudits: 2,
      auditActions: expect.any(Array),
    });
  });

  test("Stripe takes over once the store subscription has lapsed", async ({
    request,
  }) => {
    const user = await seedApiUser(request);
    await rcEvent(request, user.userId, "INITIAL_PURCHASE");
    await rcEvent(request, user.userId, "EXPIRATION");

    // past_due sends no email; the point is the provider switches
    await stripeEvent(request, "customer.subscription.created", {
      id: "sub_after_store",
      customer: "cus_after_store",
      status: "past_due",
      metadata: { userId: user.userId },
      items: { data: [] },
    });
    expect(await userRow(request, user.userId)).toMatchObject({
      subscriptionProvider: "stripe",
      stripeSubscriptionId: "sub_after_store",
      doubleSubscriptionAudits: 0,
    });
  });

  test("an event for another Stripe subscription only replaces one that has ended", async ({
    request,
  }) => {
    const user = await seedApiUser(request, { planState: "pro" });
    const before = await userRow(request, user.userId);
    const other = {
      id: "sub_replacement",
      customer: "cus_test",
      metadata: { userId: user.userId },
      items: { data: [] },
    };

    // The stored subscription is still running: ignored
    for (const type of [
      "customer.subscription.created",
      "customer.subscription.updated",
    ]) {
      await stripeEvent(request, type, { ...other, status: "active" });
    }
    expect(await userRow(request, user.userId)).toEqual(before);

    // The stored one has ended: a live replacement applies, a dead one doesn't
    await userRow(request, user.userId, { subscriptionStatus: "canceled" });
    await stripeEvent(request, "customer.subscription.updated", {
      ...other,
      status: "incomplete_expired",
    });
    expect((await userRow(request, user.userId)).stripeSubscriptionId).toBe(
      before.stripeSubscriptionId,
    );
    await stripeEvent(request, "customer.subscription.updated", {
      ...other,
      status: "active",
    });
    expect(await userRow(request, user.userId)).toMatchObject({
      stripeSubscriptionId: "sub_replacement",
      subscriptionStatus: "active",
    });
  });

  test("checkout stays refused for an active Stripe subscription whatever the provider column says", async ({
    request,
  }) => {
    const user = await seedApiUser(request, { planState: "pro" });
    await userRow(request, user.userId, { subscriptionProvider: null });
    const res = await checkout(request, user);
    expect(res.status()).toBe(409);
    expect(await res.json()).toMatchObject({ provider: "stripe" });
  });
});

test.describe("RevenueCat TRANSFER", () => {
  test("moves the store subscription to the destination user", async ({
    request,
  }) => {
    const from = await seedApiUser(request);
    const to = await seedApiUser(request);
    await rcEvent(request, from.userId, "INITIAL_PURCHASE");
    const fromRow = await userRow(request, from.userId);

    const res = await rcEvent(request, from.userId, "TRANSFER", {
      app_user_id: `$RCAnonymousID:${Math.random().toString(36).slice(2)}`,
      transferred_from: [from.userId, "$RCAnonymousID:abc"],
      transferred_to: [to.userId],
    });
    expect(res.status()).toBe(200);

    expect(await userRow(request, from.userId)).toMatchObject({
      subscriptionProvider: null,
      planTier: "free",
      subscriptionStatus: "canceled",
    });
    expect(await userRow(request, to.userId)).toMatchObject({
      subscriptionProvider: "apple",
      subscriptionStatus: "active",
      planTier: "pro",
      currentPeriodEnd: fromRow.currentPeriodEnd,
    });
    expect(await subscription(request, to)).toMatchObject({
      planTier: "pro",
      provider: "apple",
    });
  });

  test("finds the destination through the original id or an alias", async ({
    request,
  }) => {
    for (const via of ["original_app_user_id", "aliases"] as const) {
      const from = await seedApiUser(request);
      const to = await seedApiUser(request);
      await rcEvent(request, from.userId, "INITIAL_PURCHASE", {
        store: "PLAY_STORE",
      });

      const res = await rcEvent(request, from.userId, "TRANSFER", {
        app_user_id: "$RCAnonymousID:zzz",
        original_app_user_id:
          via === "original_app_user_id" ? to.userId : "$RCAnonymousID:yyy",
        aliases: via === "aliases" ? ["$RCAnonymousID:www", to.userId] : [],
        transferred_from: [from.userId],
        transferred_to: ["$RCAnonymousID:nobody"],
      });
      expect(res.status(), via).toBe(200);
      expect(await userRow(request, to.userId), via).toMatchObject({
        subscriptionProvider: "google",
        planTier: "pro",
      });
      expect(
        (await userRow(request, from.userId)).subscriptionProvider,
      ).toBeNull();
    }
  });

  test("a transfer with no real destination changes nothing", async ({
    request,
  }) => {
    const from = await seedApiUser(request);
    await rcEvent(request, from.userId, "INITIAL_PURCHASE");
    const before = await userRow(request, from.userId);
    const res = await rcEvent(request, from.userId, "TRANSFER", {
      app_user_id: "$RCAnonymousID:a",
      transferred_from: [from.userId],
      transferred_to: ["$RCAnonymousID:b", "no-such-user"],
    });
    expect(res.status()).toBe(200);
    expect(await userRow(request, from.userId)).toEqual(before);
  });

  test("an events's anonymous app_user_id falls back to the original id", async ({
    request,
  }) => {
    const user = await seedApiUser(request);
    await rcEvent(request, user.userId, "INITIAL_PURCHASE", {
      app_user_id: "$RCAnonymousID:abc",
      original_app_user_id: user.userId,
    });
    expect((await userRow(request, user.userId)).subscriptionProvider).toBe(
      "apple",
    );
  });
});

test.describe("lapsed store subscriptions", () => {
  test("report no provider and no longer block checkout", async ({
    request,
  }) => {
    const user = await seedApiUser(request);
    await rcEvent(request, user.userId, "INITIAL_PURCHASE");
    expect((await userRow(request, user.userId)).activePaidProvider).toBe(
      "apple",
    );

    // The EXPIRATION webhook never arrived and the period ended 3 days ago
    await userRow(request, user.userId, { currentPeriodEnd: iso(-3 * DAY) });
    expect(await subscription(request, user)).toMatchObject({
      planTier: "free",
      status: "expired",
      provider: null,
      cancelAtPeriodEnd: false,
    });
    // The row is not rewritten by reading it
    expect(await userRow(request, user.userId)).toMatchObject({
      subscriptionProvider: "apple",
      subscriptionStatus: "active",
      // What the checkout guard sees (checked without creating a Stripe session)
      activePaidProvider: null,
    });
  });
});

test.describe("store to store", () => {
  test("a Google purchase while Apple runs switches and is noted", async ({
    request,
  }) => {
    const user = await seedApiUser(request);
    await rcEvent(request, user.userId, "INITIAL_PURCHASE");
    await rcEvent(request, user.userId, "INITIAL_PURCHASE", {
      store: "PLAY_STORE",
    });
    expect(await userRow(request, user.userId)).toMatchObject({
      subscriptionProvider: "google",
      subscriptionStatus: "active",
      doubleSubscriptionAudits: 1,
      auditActions: expect.any(Array),
    });
    // The late Apple expiration is ignored
    await rcEvent(request, user.userId, "EXPIRATION");
    expect((await userRow(request, user.userId)).subscriptionProvider).toBe(
      "google",
    );
  });
});

test.describe("TRANSFER conflicts", () => {
  const transfer = (request: APIRequestContext, from: ApiUser, to: ApiUser) =>
    rcEvent(request, from.userId, "TRANSFER", {
      app_user_id: "$RCAnonymousID:x",
      transferred_from: [from.userId],
      transferred_to: [to.userId],
    });

  test("a destination with its own live store subscription changes nothing", async ({
    request,
  }) => {
    const from = await seedApiUser(request);
    const to = await seedApiUser(request);
    await rcEvent(request, from.userId, "INITIAL_PURCHASE");
    await rcEvent(request, to.userId, "INITIAL_PURCHASE", {
      store: "PLAY_STORE",
    });
    const fromBefore = await userRow(request, from.userId);
    const toBefore = await userRow(request, to.userId);

    expect((await transfer(request, from, to)).status()).toBe(200);
    const fromAfter = await userRow(request, from.userId);
    const toAfter = await userRow(request, to.userId);
    expect({ ...fromAfter, auditActions: [] }).toEqual({
      ...fromBefore,
      auditActions: [],
    });
    expect({ ...toAfter, auditActions: [] }).toEqual({
      ...toBefore,
      auditActions: [],
    });
    expect(fromAfter.auditActions).toContain("billing.transfer_conflict");
    expect(toAfter.auditActions).toContain("billing.transfer_conflict");
  });

  test("a destination with a live Stripe subscription changes nothing", async ({
    request,
  }) => {
    const from = await seedApiUser(request);
    const to = await seedApiUser(request, { planState: "pro" });
    await rcEvent(request, from.userId, "INITIAL_PURCHASE");
    const fromBefore = await userRow(request, from.userId);
    const toBefore = await userRow(request, to.userId);

    await transfer(request, from, to);
    expect(await userRow(request, from.userId)).toMatchObject({
      subscriptionProvider: "apple",
      subscriptionStatus: fromBefore.subscriptionStatus,
      planTier: "pro",
    });
    expect(await userRow(request, to.userId)).toMatchObject({
      subscriptionProvider: "stripe",
      stripeSubscriptionId: toBefore.stripeSubscriptionId,
    });
    expect((await userRow(request, from.userId)).auditActions).toContain(
      "billing.transfer_conflict",
    );
  });

  test("a lapsed source isn't moved", async ({ request }) => {
    const from = await seedApiUser(request);
    const to = await seedApiUser(request);
    await rcEvent(request, from.userId, "INITIAL_PURCHASE");
    await userRow(request, from.userId, { currentPeriodEnd: iso(-5 * DAY) });
    await transfer(request, from, to);
    expect((await userRow(request, to.userId)).subscriptionProvider).toBeNull();
    expect((await userRow(request, from.userId)).auditActions).toContain(
      "billing.transfer_skipped",
    );
  });

  test("opposite transfers racing leave one consistent owner", async ({
    request,
  }) => {
    for (let round = 0; round < 3; round++) {
      const p = await seedApiUser(request);
      const q = await seedApiUser(request);
      await rcEvent(request, p.userId, "INITIAL_PURCHASE");

      const results = await Promise.all([
        transfer(request, p, q),
        transfer(request, q, p),
      ]);
      for (const r of results) expect(r.status()).toBe(200);

      const rows = [
        await userRow(request, p.userId),
        await userRow(request, q.userId),
      ];
      const owners = rows.filter((r) => r.subscriptionProvider === "apple");
      expect(owners, `round ${round}`).toHaveLength(1);
      expect(owners[0]).toMatchObject({
        planTier: "pro",
        subscriptionStatus: "active",
      });
      const others = rows.filter((r) => r.subscriptionProvider !== "apple");
      expect(others[0].planTier).toBe("free");
    }
  });
});

test.describe("test purchases (Test Store / sandbox) only count for testers", () => {
  test("a sandbox purchase by an ordinary user changes nothing", async ({
    request,
  }) => {
    const user = await seedApiUser(request, { planState: "free" });
    const res = await rcEvent(request, user.userId, "INITIAL_PURCHASE", {
      environment: "SANDBOX",
    });
    expect(res.status()).toBe(200);
    const row = await userRow(request, user.userId);
    expect(row.planTier).toBe("free");
    expect(row.subscriptionProvider).toBeNull();
  });

  test("a Test Store purchase by an ordinary user changes nothing", async ({
    request,
  }) => {
    const user = await seedApiUser(request, { planState: "free" });
    const res = await rcEvent(request, user.userId, "INITIAL_PURCHASE", {
      store: "TEST_STORE",
      environment: "SANDBOX",
    });
    expect(res.status()).toBe(200);
    expect((await userRow(request, user.userId)).planTier).toBe("free");
  });

  test("an admin's Test Store purchase applies, Premium included", async ({
    request,
  }) => {
    const admin = await seedApiUser(request, {
      planState: "free",
      role: "admin",
    });
    const res = await rcEvent(request, admin.userId, "INITIAL_PURCHASE", {
      store: "TEST_STORE",
      environment: "SANDBOX",
      product_id: "premium_monthly",
      entitlement_ids: ["Simple Expenses Pro", "Simple Expenses Premium"],
    });
    expect(res.status()).toBe(200);
    const row = await userRow(request, admin.userId);
    expect(row.planTier).toBe("premium");
    expect(row.subscriptionStatus).toBe("active");
    // Test Store subscriptions follow the App Store rules
    expect(row.subscriptionProvider).toBe("apple");

    // ...and its expiry from the same store ends it
    await rcEvent(request, admin.userId, "EXPIRATION", {
      store: "TEST_STORE",
      environment: "SANDBOX",
    });
    expect((await userRow(request, admin.userId)).planTier).toBe("free");
  });
});
