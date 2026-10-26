import { test, expect } from "@playwright/test";
import { seedApiUser } from "../fixtures/api";

test("a seeded user's bearer token authenticates v1 requests", async ({
  request,
}) => {
  const user = await seedApiUser(request);

  const res = await request.get("/api/v1/auth/me", {
    headers: user.authHeaders,
  });

  expect(res.status()).toBe(200);
  expect((await res.json()).email).toBe(user.email);
});

test("v1 rejects requests without a token", async ({ request }) => {
  const res = await request.get("/api/v1/auth/me");

  expect(res.status()).toBe(401);
});
