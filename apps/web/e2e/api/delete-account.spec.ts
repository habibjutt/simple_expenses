import { test, expect, type APIRequestContext } from "@playwright/test";
import { randomTestIp, seedApiUser, type ApiUser } from "../fixtures/api";

// Deleting the account from the app (GAP-1, BIL-6): DELETE /api/v1/user needs
// the account's password, and deletes the user and everything they own.

function getMe(request: APIRequestContext, user: ApiUser) {
  return request.get("/api/v1/auth/me", { headers: user.authHeaders });
}

function deleteAccount(
  request: APIRequestContext,
  user: ApiUser,
  data: unknown,
) {
  return request.delete("/api/v1/user", { headers: user.authHeaders, data });
}

test("requires a token", async ({ request }) => {
  const res = await request.delete("/api/v1/user", {
    data: { password: "x" },
  });
  expect(res.status()).toBe(401);
  expect((await request.get("/api/v1/user")).status()).toBe(401);
});

test("GET says the password is needed and no store subscription is involved", async ({
  request,
}) => {
  const user = await seedApiUser(request);

  const res = await request.get("/api/v1/user", { headers: user.authHeaders });

  expect(res.status()).toBe(200);
  expect(await res.json()).toEqual({
    hasPassword: true,
    storeSubscription: null,
    appleSignIn: false,
  });
});

test("GET warns about a store subscription only while it is live, past_due included", async ({
  request,
}) => {
  const day = 86_400_000;
  const cases: Array<[Record<string, unknown>, string | null]> = [
    // Live, and still billed in the store's retry period
    [
      {
        subscriptionStatus: "active",
        currentPeriodEnd: new Date(Date.now() + 20 * day).toISOString(),
      },
      "apple",
    ],
    [
      {
        subscriptionStatus: "past_due",
        currentPeriodEnd: new Date(Date.now() - 3 * day).toISOString(),
      },
      "apple",
    ],
    // Lapsed: the expiry webhook was missed, the plan already counts as free
    [
      {
        subscriptionStatus: "active",
        currentPeriodEnd: new Date(Date.now() - 3 * day).toISOString(),
      },
      null,
    ],
    [{ subscriptionStatus: "canceled", currentPeriodEnd: null }, null],
  ];

  for (const [fields, expected] of cases) {
    const user = await seedApiUser(request);
    const set = await request.post("/api/test-utils/user-subscription", {
      data: {
        userId: user.userId,
        set: { subscriptionProvider: "apple", ...fields },
      },
      headers: { "X-Forwarded-For": randomTestIp() },
    });
    expect(set.ok(), await set.text()).toBe(true);

    const res = await request.get("/api/v1/user", {
      headers: user.authHeaders,
    });
    expect(res.status()).toBe(200);
    expect((await res.json()).storeSubscription, JSON.stringify(fields)).toBe(
      expected,
    );
  }
});

test("a wrong or missing password is refused and nothing is deleted", async ({
  request,
}) => {
  const user = await seedApiUser(request);

  const wrong = await deleteAccount(request, user, { password: "not-it-1234" });
  expect(wrong.status()).toBe(400);
  expect(await wrong.json()).toEqual({ error: "Password is incorrect" });

  const missing = await deleteAccount(request, user, {});
  expect(missing.status()).toBe(400);
  expect(await missing.json()).toEqual({
    error: "Enter your password to delete your account.",
  });

  // The email alone doesn't do for an account that has a password
  const emailOnly = await deleteAccount(request, user, { email: user.email });
  expect(emailOnly.status()).toBe(400);

  expect((await getMe(request, user)).status()).toBe(200);
});

test("the correct password deletes the account and ends its sessions", async ({
  request,
}) => {
  const user = await seedApiUser(request);
  // Something the account owns, which must go with it
  const account = await request.post("/api/v1/bank-accounts", {
    headers: user.authHeaders,
    data: { name: "Doomed", initialBalance: 10, currency: "AED" },
  });
  expect(account.status()).toBe(201);

  const res = await deleteAccount(request, user, { password: user.password });
  expect(res.status()).toBe(200);
  expect(await res.json()).toEqual({ success: true });

  // The token is dead, and so is the login
  expect((await getMe(request, user)).status()).toBe(401);
  const login = await request.post("/api/v1/auth/login", {
    headers: { "X-Forwarded-For": randomTestIp() },
    data: { email: user.email, password: user.password },
  });
  expect(login.status()).toBe(401);
  expect(await login.json()).toMatchObject({
    code: "INVALID_EMAIL_OR_PASSWORD",
  });

  // Deleting again finds no session
  expect((await deleteAccount(request, user, user)).status()).toBe(401);
});

test("repeated wrong passwords are limited", async ({ request }) => {
  const user = await seedApiUser(request);

  for (let attempt = 0; attempt < 5; attempt++) {
    const res = await deleteAccount(request, user, { password: "nope-12345" });
    expect(res.status()).toBe(400);
  }
  const limited = await deleteAccount(request, user, {
    password: "nope-12345",
  });
  expect(limited.status()).toBe(429);
  expect(Number(limited.headers()["retry-after"])).toBeGreaterThan(0);

  // Even the right password waits
  const right = await deleteAccount(request, user, { password: user.password });
  expect(right.status()).toBe(429);
  expect((await getMe(request, user)).status()).toBe(200);
});
