import { test, expect, type APIRequestContext } from "@playwright/test";
import { seedApiUser, type ApiUser } from "../fixtures/api";

// subscriptionStatus, onboardingCompleted and preferredCurrency are Better Auth
// additionalFields that only the server may write (SEC-2). Better Auth's own
// update-user endpoint may reject them or ignore them, but the stored values
// must not change.

/** POST to Better Auth's update-user endpoint as the user. */
function updateUser(
  request: APIRequestContext,
  user: ApiUser,
  data: Record<string, unknown>,
) {
  return request.post("/api/auth/update-user", {
    headers: user.authHeaders,
    data,
  });
}

async function getMe(request: APIRequestContext, user: ApiUser) {
  const res = await request.get("/api/v1/auth/me", {
    headers: user.authHeaders,
  });
  expect(res.status()).toBe(200);
  return res.json();
}

// Control for the tests below: their writes must fail because of the field,
// not because update-user rejected the bearer token.
test("update-user accepts the user's bearer token", async ({ request }) => {
  const user = await seedApiUser(request);

  const res = await updateUser(request, user, { name: "Renamed Tester" });

  expect(res.status()).toBe(200);
  expect((await getMe(request, user)).name).toBe("Renamed Tester");
});

test("a Pro user can't switch their subscription to trialing", async ({
  request,
}) => {
  const user = await seedApiUser(request, { planState: "pro" });

  await updateUser(request, user, { subscriptionStatus: "trialing" });

  const res = await request.get("/api/v1/billing/subscription", {
    headers: user.authHeaders,
  });
  expect(res.status()).toBe(200);
  expect(await res.json()).toMatchObject({ planTier: "pro", status: "active" });
  expect((await getMe(request, user)).subscriptionStatus).toBe("active");
});

test("onboardingCompleted can't be reset", async ({ request }) => {
  const user = await seedApiUser(request, { planState: "pro" });

  await updateUser(request, user, { onboardingCompleted: false });

  expect((await getMe(request, user)).onboardingCompleted).toBe(true);
});

test("preferredCurrency can't be set to an arbitrary code", async ({
  request,
}) => {
  const user = await seedApiUser(request);

  await updateUser(request, user, { preferredCurrency: "XYZ" });

  expect((await getMe(request, user)).preferredCurrency).toBe("AED");
});
