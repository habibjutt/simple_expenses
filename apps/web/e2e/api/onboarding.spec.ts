import { test, expect } from "@playwright/test";
import { seedApiUser } from "../fixtures/api";

async function getMe(
  request: import("@playwright/test").APIRequestContext,
  headers: Record<string, string>,
) {
  const res = await request.get("/api/v1/auth/me", { headers });
  expect(res.status()).toBe(200);
  return res.json();
}

test("onboarding needs a signed-in user", async ({ request }) => {
  const res = await request.post("/api/v1/user/onboarding", { data: {} });
  expect(res.status()).toBe(401);
});

test("a new user has onboarding to do, and finishing it sets the flag", async ({
  request,
}) => {
  const user = await seedApiUser(request, { onboardingCompleted: false });
  const headers = user.authHeaders;
  expect((await getMe(request, headers)).onboardingCompleted).toBe(false);

  const res = await request.post("/api/v1/user/onboarding", {
    headers,
    data: {},
  });
  expect(res.status(), await res.text()).toBe(200);
  expect(await res.json()).toMatchObject({ onboardingCompleted: true });

  const me = await getMe(request, headers);
  expect(me.onboardingCompleted).toBe(true);
  expect(me.preferredCurrency).toBe("AED");
});

test("onboarding sets the preferred currency and can be repeated", async ({
  request,
}) => {
  const user = await seedApiUser(request, { onboardingCompleted: false });
  const headers = user.authHeaders;

  for (let i = 0; i < 2; i++) {
    const res = await request.post("/api/v1/user/onboarding", {
      headers,
      data: { currency: "USD" },
    });
    expect(res.status(), await res.text()).toBe(200);
  }
  const me = await getMe(request, headers);
  expect(me.onboardingCompleted).toBe(true);
  expect(me.preferredCurrency).toBe("USD");

  // Without a currency, an earlier choice is kept
  const again = await request.post("/api/v1/user/onboarding", { headers });
  expect(again.status()).toBe(200);
  expect((await getMe(request, headers)).preferredCurrency).toBe("USD");
});

test("onboarding rejects a currency that isn't supported", async ({
  request,
}) => {
  const user = await seedApiUser(request, { onboardingCompleted: false });
  const headers = user.authHeaders;

  for (const currency of ["XYZ", 5, ""]) {
    const res = await request.post("/api/v1/user/onboarding", {
      headers,
      data: { currency },
    });
    expect(res.status(), `currency ${JSON.stringify(currency)}`).toBe(400);
  }
  const me = await getMe(request, headers);
  expect(me.onboardingCompleted).toBe(false);
  expect(me.preferredCurrency).toBe("AED");
});

test("onboarding rejects a body that isn't a JSON object", async ({
  request,
}) => {
  const user = await seedApiUser(request, { onboardingCompleted: false });
  const res = await request.post("/api/v1/user/onboarding", {
    headers: { ...user.authHeaders, "Content-Type": "application/json" },
    data: "[1]",
  });
  expect(res.status()).toBe(400);
});
