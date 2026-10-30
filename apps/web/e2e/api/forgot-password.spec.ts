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

// Forgot password from the app (MOB-5). The route always answers 200 so it
// doesn't say which emails are registered, and sends the web reset link.
//
// The first group sends no email and runs against any server. The second sends
// real emails, so it only runs against a server that delivers to Mailpit.

function forgotPassword(
  request: APIRequestContext,
  data: unknown,
  ip = randomTestIp(),
) {
  return request.post("/api/v1/auth/forgot-password", {
    headers: { "X-Forwarded-For": ip },
    data,
  });
}

/** The key of the per-email send limit (rateLimitByEmail in lib/rate-limit.ts). */
function emailLimitKey(email: string) {
  const hash = createHash("sha256").update(email.toLowerCase()).digest("hex");
  return `email|forgot-password|${hash}`;
}

test.describe("no email", () => {
  test("needs an email", async ({ request }) => {
    for (const data of [{}, { email: 42 }]) {
      const res = await forgotPassword(request, data);
      expect(res.status()).toBe(400);
      expect(await res.json()).toEqual({ error: "email is required" });
    }
  });

  test("an invalid email address is a 400", async ({ request }) => {
    const res = await forgotPassword(request, { email: "not-an-email" });
    expect(res.status()).toBe(400);
  });

  test("an unknown email gets the same 200 as a known one", async ({
    request,
  }) => {
    const res = await forgotPassword(request, {
      email: `nobody-${Date.now()}@test.local`,
    });
    expect(res.status()).toBe(200);
    expect(await res.json()).toEqual({ success: true });
  });

  test("an email over 254 characters is a 400", async ({ request }) => {
    const res = await forgotPassword(request, {
      email: `${"a".repeat(250)}@t.co`,
    });
    expect(res.status()).toBe(400);
  });

  test("returns 429 with Retry-After at the per-email limit, from any IP, whether or not the email exists and whatever its case", async ({
    request,
  }) => {
    const user = await seedApiUser(request);
    const unknown = `nobody-${Date.now()}@test.local`;
    for (const email of [user.email, unknown]) {
      const fill = await request.put("/api/test-utils/rate-limit", {
        data: { key: emailLimitKey(email), count: 3 },
      });
      expect(fill.status()).toBe(204);

      // A different IP each time, so the per-IP limit isn't what answers.
      // Refused before Better Auth looks the email up, so no email is sent.
      for (const address of [email, email.toUpperCase()]) {
        const res = await forgotPassword(request, { email: address });
        expect(res.status(), address).toBe(429);
        expect(Number(res.headers()["retry-after"])).toBeGreaterThan(0);
      }
    }

    // Another address is unaffected
    const other = await forgotPassword(request, {
      email: `nobody-other-${Date.now()}@test.local`,
    });
    expect(other.status()).toBe(200);
  });

  test("returns 429 with Retry-After at the limit, whether or not the email exists", async ({
    request,
  }) => {
    const user = await seedApiUser(request);
    const ip = randomTestIp();
    const fill = await request.put("/api/test-utils/rate-limit", {
      data: { key: `${ip}|/request-password-reset`, count: 1_000_000 },
    });
    expect(fill.status()).toBe(204);

    // Refused before Better Auth looks the email up, so no email is sent
    for (const email of [user.email, `nobody-${Date.now()}@test.local`]) {
      const res = await forgotPassword(request, { email }, ip);
      expect(res.status()).toBe(429);
      expect(Number(res.headers()["retry-after"])).toBeGreaterThan(0);
    }
  });
});

test.describe("emails", () => {
  test.skip(!MAILPIT_URL, emailTestsSkipReason);

  test("a known email gets one reset email whose link opens the web reset page", async ({
    request,
  }) => {
    const user = await seedApiUser(request);

    const res = await forgotPassword(request, { email: user.email });
    expect(res.status()).toBe(200);
    expect(await res.json()).toEqual({ success: true });

    const [message] = await waitForEmails(request, user.email, 1);
    expect(await countEmailsAfterSettling(request, user.email)).toBe(1);

    // Better Auth checks the token, then redirects to the page we gave it
    const link = await linkInEmail(request, message.ID, "http");
    const redirect = await request.get(link, { maxRedirects: 0 });
    expect(redirect.status()).toBe(302);
    const target = new URL(redirect.headers()["location"]);
    expect(target.pathname).toBe("/reset-password");
    expect(target.searchParams.get("token")).toBeTruthy();
  });

  test("the fourth request for one address in an hour is refused, from another IP too, and sends no fourth email", async ({
    request,
  }) => {
    const user = await seedApiUser(request);

    for (let i = 0; i < 3; i++) {
      const res = await forgotPassword(request, { email: user.email });
      expect(res.status()).toBe(200);
    }
    await waitForEmails(request, user.email, 3);

    const refused = await forgotPassword(request, {
      email: user.email.toUpperCase(),
    });
    expect(refused.status()).toBe(429);
    expect(await countEmailsAfterSettling(request, user.email)).toBe(3);
  });

  test("an unknown email gets 200 and no email", async ({ request }) => {
    const email = `nobody-${Date.now()}@test.local`;
    const res = await forgotPassword(request, { email });
    expect(res.status()).toBe(200);
    expect(await countEmailsAfterSettling(request, email)).toBe(0);
  });
});
