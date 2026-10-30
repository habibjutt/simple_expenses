import { test, expect, type APIRequestContext } from "@playwright/test";
import { randomTestIp, seedApiUser, type ApiUser } from "../fixtures/api";

// v1 login and signup must go through Better Auth's rate limiter (SEC-3).
// Locally the sign-in limit is 100 per 15 minutes, so rather than sending
// requests until one is refused, these tests read the limiter's stored bucket
// for the caller's IP (see app/api/test-utils/rate-limit).
//
// None of them creates a user: a real signup would send a verification email
// on every run. The signup tests use the email of an existing user, or are
// refused by the limiter before Better Auth gets as far as creating the account.

interface Bucket {
  key: string;
  count: number;
  lastRequest: number;
}

function bucketKey(ip: string, authPath: string) {
  return `${ip}|${authPath}`;
}

async function getBucket(
  request: APIRequestContext,
  ip: string,
  authPath: string,
): Promise<Bucket | null> {
  const res = await request.get("/api/test-utils/rate-limit", {
    params: { key: bucketKey(ip, authPath) },
  });
  expect(res.status()).toBe(200);
  return res.json();
}

function login(
  request: APIRequestContext,
  ip: string,
  data: { email: string; password: string },
) {
  return request.post("/api/v1/auth/login", {
    headers: { "X-Forwarded-For": ip },
    data,
  });
}

/** Sets the user's emailVerified back to false, as it is right after a signup. */
async function markUnverified(
  request: APIRequestContext,
  admin: ApiUser,
  user: ApiUser,
) {
  const res = await request.post("/api/auth/admin/update-user", {
    headers: admin.authHeaders,
    data: { userId: user.userId, data: { emailVerified: false } },
  });
  expect(res.status()).toBe(200);
}

/** Fills the IP's bucket for the auth path, so its next request is refused. */
async function useUpLimit(
  request: APIRequestContext,
  ip: string,
  authPath: string,
) {
  const res = await request.put("/api/test-utils/rate-limit", {
    data: { key: bucketKey(ip, authPath), count: 1_000_000 },
  });
  expect(res.status()).toBe(204);
}

test("v1 logins count against Better Auth's sign-in limit for the caller's IP", async ({
  request,
}) => {
  const user = await seedApiUser(request);
  const ip = randomTestIp();
  const startedAt = Date.now();

  const failed = await login(request, ip, {
    email: user.email,
    password: "wrong-password",
  });
  expect(failed.status()).toBe(401);
  expect(await failed.json()).toEqual({
    error: "Invalid email or password",
    code: "INVALID_EMAIL_OR_PASSWORD",
  });

  const afterFailure = await getBucket(request, ip, "/sign-in/email");
  expect(afterFailure, "no sign-in bucket recorded for the IP").not.toBeNull();
  expect(afterFailure!.lastRequest).toBeGreaterThanOrEqual(startedAt);

  const succeeded = await login(request, ip, {
    email: user.email,
    password: user.password,
  });
  expect(succeeded.status()).toBe(200);
  expect(await succeeded.json()).toMatchObject({
    token: expect.any(String),
    user: { email: user.email },
  });

  const afterSuccess = await getBucket(request, ip, "/sign-in/email");
  expect(afterSuccess?.count).toBe(afterFailure!.count + 1);
});

test("v1 login returns 429 with Retry-After once the limit is used up", async ({
  request,
}) => {
  const user = await seedApiUser(request);
  const ip = randomTestIp();
  await useUpLimit(request, ip, "/sign-in/email");

  const res = await login(request, ip, {
    email: user.email,
    password: user.password,
  });

  expect(res.status()).toBe(429);
  expect((await res.json()).error).toMatch(/too many requests/i);
  expect(Number(res.headers()["retry-after"])).toBeGreaterThan(0);
});

test("v1 signup counts against the sign-up and sign-in limits", async ({
  request,
}) => {
  // Signing up with the email of an existing, unverified user creates nothing:
  // with requireEmailVerification, Better Auth answers as if it had, without
  // sending mail (unless auth.ts sets onExistingUserSignUp). The sign-in that
  // follows is refused until the email is verified, as it is after a real
  // signup, and both limits count the call.
  const admin = await seedApiUser(request, { role: "admin" });
  const user = await seedApiUser(request);
  await markUnverified(request, admin, user);
  const ip = randomTestIp();
  const startedAt = Date.now();

  const res = await request.post("/api/v1/auth/signup", {
    headers: { "X-Forwarded-For": ip },
    data: {
      email: user.email,
      password: user.password,
      name: "Rate Limit Tester",
    },
  });

  expect(res.status()).toBe(403);
  expect(await res.json()).toEqual({
    error: "Email not verified",
    code: "EMAIL_NOT_VERIFIED",
  });

  for (const authPath of ["/sign-up/email", "/sign-in/email"]) {
    const bucket = await getBucket(request, ip, authPath);
    expect(bucket, `no ${authPath} bucket recorded for the IP`).not.toBeNull();
    expect(bucket!.lastRequest).toBeGreaterThanOrEqual(startedAt);
  }
});

test("v1 signup returns 429 with Retry-After once the limit is used up, and creates no account", async ({
  request,
}) => {
  const ip = randomTestIp();
  const email = `rate-limit-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@test.local`;
  const password = "Test1234!";
  await useUpLimit(request, ip, "/sign-up/email");

  const res = await request.post("/api/v1/auth/signup", {
    headers: { "X-Forwarded-For": ip },
    data: { email, password, name: "Rate Limit Tester" },
  });

  expect(res.status()).toBe(429);
  expect((await res.json()).error).toMatch(/too many requests/i);
  expect(Number(res.headers()["retry-after"])).toBeGreaterThan(0);

  // The limiter refused the request before the account was created, so no
  // verification email was sent either. Had it been created, this login would
  // fail with 403 EMAIL_NOT_VERIFIED instead of not finding the user.
  const afterwards = await login(request, ip, { email, password });
  expect(afterwards.status()).toBe(401);
  expect(await afterwards.json()).toEqual({
    error: "Invalid email or password",
    code: "INVALID_EMAIL_OR_PASSWORD",
  });
});
