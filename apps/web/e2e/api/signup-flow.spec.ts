import { createHash } from "node:crypto";
import { test, expect, type APIRequestContext } from "@playwright/test";
import { randomTestIp, seedApiUser } from "../fixtures/api";
import {
  MAILPIT_URL,
  countEmailsAfterSettling,
  emailTestsSkipReason,
  linkInEmail,
  waitForEmails,
} from "../fixtures/mailpit";

// Signing up from the app (MOB-4, MOB-8) and asking for the verification email
// again (GAP-10). v1 signup creates the account and answers 201
// { requiresVerification: true }; the user verifies by email, then logs in.
//
// The first group sends no email and runs against any server. The second sends
// real emails, so it only runs against a server that delivers to Mailpit.

const PASSWORD = "Test1234!";

function uniqueEmail(prefix = "signup-flow") {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@test.local`;
}

function post(
  request: APIRequestContext,
  path: string,
  data: unknown,
  ip = randomTestIp(),
) {
  return request.post(path, { headers: { "X-Forwarded-For": ip }, data });
}

function signup(
  request: APIRequestContext,
  data: Record<string, unknown>,
  ip?: string,
) {
  return post(request, "/api/v1/auth/signup", data, ip);
}

/** The key of the per-email send limit (rateLimitByEmail in lib/rate-limit.ts). */
function emailLimitKey(scope: string, email: string) {
  const hash = createHash("sha256").update(email.toLowerCase()).digest("hex");
  return `email|${scope}|${hash}`;
}

function login(request: APIRequestContext, email: string, password = PASSWORD) {
  return post(request, "/api/v1/auth/login", { email, password });
}

test.describe("validation and rate limit (no email)", () => {
  test("a missing field is a 400", async ({ request }) => {
    for (const data of [
      {},
      { email: uniqueEmail(), password: PASSWORD },
      { name: "Tester", password: PASSWORD },
      { name: "Tester", email: uniqueEmail() },
    ]) {
      const res = await signup(request, data);
      expect(res.status(), JSON.stringify(data)).toBe(400);
      expect(await res.json()).toEqual({
        error: "email, password, and name are required",
      });
    }
  });

  test("a body that isn't JSON, or has non-string fields, is a 400", async ({
    request,
  }) => {
    const notJson = await request.post("/api/v1/auth/signup", {
      headers: {
        "X-Forwarded-For": randomTestIp(),
        "Content-Type": "application/json",
      },
      data: Buffer.from("{not json"),
    });
    expect(notJson.status()).toBe(400);
    expect(await notJson.json()).toEqual({ error: "Invalid JSON body" });

    const wrongTypes = await signup(request, {
      name: { first: "x" },
      email: uniqueEmail(),
      password: PASSWORD,
    });
    expect(wrongTypes.status()).toBe(400);
  });

  test("a name of only HTML tags is a 400", async ({ request }) => {
    const res = await signup(request, {
      name: "<b></b>",
      email: uniqueEmail(),
      password: PASSWORD,
    });
    expect(res.status()).toBe(400);
    expect(await res.json()).toEqual({ error: "name is required" });
  });

  test("an invalid email or a short password gets Better Auth's message", async ({
    request,
  }) => {
    const badEmail = await signup(request, {
      name: "Tester",
      email: "not-an-email",
      password: PASSWORD,
    });
    expect(badEmail.status()).toBe(400);
    expect((await badEmail.json()).error).toEqual(expect.any(String));

    const email = uniqueEmail();
    const shortPassword = await signup(request, {
      name: "Tester",
      email,
      password: "short",
    });
    expect(shortPassword.status()).toBe(400);
    expect(await shortPassword.json()).toMatchObject({
      error: "Password too short",
      code: "PASSWORD_TOO_SHORT",
    });

    // Neither created an account
    expect((await login(request, email, "short")).status()).toBe(401);
  });

  test("a name over 100 characters, or an email over the length limits, is a 400 and creates no account", async ({
    request,
  }) => {
    const longName = await signup(request, {
      name: "a".repeat(101),
      email: uniqueEmail(),
      password: PASSWORD,
    });
    expect(longName.status()).toBe(400);
    expect((await longName.json()).error).toMatch(/name/i);

    // Local part over 64 characters, then a whole address over 254
    for (const email of [
      `${"a".repeat(65)}@test.local`,
      `${"a".repeat(60)}@${"b".repeat(63)}.${"c".repeat(63)}.${"d".repeat(63)}.${"e".repeat(60)}.com`,
    ]) {
      const res = await signup(request, {
        name: "Tester",
        email,
        password: PASSWORD,
      });
      expect(res.status(), email.length.toString()).toBe(400);
      expect(await res.json()).toEqual({ error: "email is too long" });
      expect((await login(request, email)).status()).not.toBe(200);
    }
  });

  test("returns 429 with Retry-After at the limit, and creates no account", async ({
    request,
  }) => {
    const ip = randomTestIp();
    const email = uniqueEmail();
    const fill = await request.put("/api/test-utils/rate-limit", {
      data: { key: `${ip}|/sign-up/email`, count: 1_000_000 },
    });
    expect(fill.status()).toBe(204);

    const res = await signup(
      request,
      { name: "Tester", email, password: PASSWORD },
      ip,
    );

    expect(res.status()).toBe(429);
    expect((await res.json()).error).toMatch(/too many requests/i);
    expect(Number(res.headers()["retry-after"])).toBeGreaterThan(0);
    expect((await login(request, email)).status()).toBe(401);
  });
});

test.describe("resend-verification (no email)", () => {
  test("needs an email", async ({ request }) => {
    const res = await post(request, "/api/v1/auth/resend-verification", {});
    expect(res.status()).toBe(400);
    expect(await res.json()).toEqual({ error: "email is required" });
  });

  test("an unknown email gets the same 200", async ({ request }) => {
    const res = await post(request, "/api/v1/auth/resend-verification", {
      email: uniqueEmail("unknown"),
    });
    expect(res.status()).toBe(200);
    expect(await res.json()).toEqual({ success: true });
  });

  test("an already verified email gets the same 200", async ({ request }) => {
    const user = await seedApiUser(request); // seeded users are verified
    const res = await post(request, "/api/v1/auth/resend-verification", {
      email: user.email,
    });
    expect(res.status()).toBe(200);
    expect(await res.json()).toEqual({ success: true });
  });

  test("an email over 254 characters is a 400", async ({ request }) => {
    const res = await post(request, "/api/v1/auth/resend-verification", {
      email: `${"a".repeat(250)}@t.co`,
    });
    expect(res.status()).toBe(400);
  });

  test("returns 429 with Retry-After at the per-email limit, from any IP, whether or not the email exists and whatever its case", async ({
    request,
  }) => {
    const user = await seedApiUser(request);
    const unknown = uniqueEmail("unknown");
    for (const email of [user.email, unknown]) {
      const fill = await request.put("/api/test-utils/rate-limit", {
        data: { key: emailLimitKey("resend-verification", email), count: 3 },
      });
      expect(fill.status()).toBe(204);

      // A different IP each time, so the per-IP limit isn't what answers
      for (const address of [email, email.toUpperCase()]) {
        const res = await post(request, "/api/v1/auth/resend-verification", {
          email: address,
        });
        expect(res.status(), address).toBe(429);
        expect(Number(res.headers()["retry-after"])).toBeGreaterThan(0);
      }
    }

    // Another address is unaffected
    const other = await post(request, "/api/v1/auth/resend-verification", {
      email: uniqueEmail("unknown"),
    });
    expect(other.status()).toBe(200);
  });

  test("returns 429 with Retry-After at the limit", async ({ request }) => {
    const ip = randomTestIp();
    const fill = await request.put("/api/test-utils/rate-limit", {
      data: { key: `${ip}|/send-verification-email`, count: 1_000_000 },
    });
    expect(fill.status()).toBe(204);

    const res = await post(
      request,
      "/api/v1/auth/resend-verification",
      { email: uniqueEmail("limited") },
      ip,
    );

    expect(res.status()).toBe(429);
    expect(Number(res.headers()["retry-after"])).toBeGreaterThan(0);
  });
});

test.describe("emails", () => {
  test.skip(!MAILPIT_URL, emailTestsSkipReason);

  test("signup answers 201 for a new and an existing email; login waits for verification; resend sends one email", async ({
    request,
  }) => {
    const email = uniqueEmail();

    // A new email: account created, one verification email
    const created = await signup(request, {
      name: "Signup Flow",
      email,
      password: PASSWORD,
    });
    expect(created.status()).toBe(201);
    expect(await created.json()).toEqual({ requiresVerification: true });
    const [first] = await waitForEmails(request, email, 1);

    // The same email again: the same answer, and no second email
    const again = await signup(request, {
      name: "Signup Flow",
      email,
      password: PASSWORD,
    });
    expect(again.status()).toBe(201);
    expect(await again.json()).toEqual({ requiresVerification: true });
    expect(await countEmailsAfterSettling(request, email)).toBe(1);

    // Logging in before verifying is refused with a code the app can act on
    const early = await login(request, email);
    expect(early.status()).toBe(403);
    expect(await early.json()).toEqual({
      error: "Email not verified",
      code: "EMAIL_NOT_VERIFIED",
    });

    // Resend: 200 and exactly one more email
    const resent = await post(request, "/api/v1/auth/resend-verification", {
      email,
    });
    expect(resent.status()).toBe(200);
    expect(await resent.json()).toEqual({ success: true });
    const [, second] = await waitForEmails(request, email, 2);
    expect(second.ID).not.toBe(first.ID);

    // The link verifies the account and lands on the page that sends the user
    // back to the app; after that, login works
    const link = await linkInEmail(request, second.ID, "http");
    const verify = await request.get(link, { maxRedirects: 0 });
    expect(verify.status()).toBe(302);
    expect(new URL(verify.headers()["location"]).pathname).toBe("/verified");

    const ok = await login(request, email);
    expect(ok.status()).toBe(200);
    expect(await ok.json()).toMatchObject({
      token: expect.any(String),
      user: { email, emailVerified: true },
    });
  });

  test("sign-ups for the same new email at the same time all answer 201, and send one email", async ({
    request,
  }) => {
    const email = uniqueEmail("race");

    const responses = await Promise.all(
      Array.from({ length: 5 }, () =>
        signup(request, { name: "Race", email, password: PASSWORD }),
      ),
    );

    for (const res of responses) {
      expect(res.status()).toBe(201);
      expect(await res.json()).toEqual({ requiresVerification: true });
    }
    await waitForEmails(request, email, 1);
    expect(await countEmailsAfterSettling(request, email)).toBe(1);
  });

  test("resend for a verified or unknown email sends nothing", async ({
    request,
  }) => {
    const user = await seedApiUser(request);
    const unknown = uniqueEmail("unknown");
    for (const email of [user.email, unknown]) {
      const res = await post(request, "/api/v1/auth/resend-verification", {
        email,
      });
      expect(res.status()).toBe(200);
      expect(await countEmailsAfterSettling(request, email)).toBe(0);
    }
  });
});
