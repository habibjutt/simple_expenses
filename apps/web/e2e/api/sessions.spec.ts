import { test, expect, type APIRequestContext } from "@playwright/test";
import { seedApiUser, seedCookieUser } from "../fixtures/api";

// Changing the password and banning a user must end existing sessions
// (SEC-4, SEC-6), including ones that authenticate with session cookies.

function getMe(request: APIRequestContext, headers: Record<string, string>) {
  return request.get("/api/v1/auth/me", { headers });
}

function changePassword(
  request: APIRequestContext,
  headers: Record<string, string>,
  data: { currentPassword: string; newPassword: string },
) {
  return request.post("/api/v1/auth/change-password", { headers, data });
}

test.describe("change-password", () => {
  test("revokes the old token and returns a new one", async ({ request }) => {
    const user = await seedApiUser(request);

    const res = await changePassword(request, user.authHeaders, {
      currentPassword: user.password,
      newPassword: "Changed1234!",
    });

    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body).toEqual({ success: true, token: expect.any(String) });

    expect((await getMe(request, user.authHeaders)).status()).toBe(401);

    const newHeaders = {
      ...user.authHeaders,
      Authorization: `Bearer ${body.token}`,
    };
    const me = await getMe(request, newHeaders);
    expect(me.status()).toBe(200);
    expect((await me.json()).email).toBe(user.email);
  });

  test("a wrong current password returns 400 and keeps the session", async ({
    request,
  }) => {
    const user = await seedApiUser(request);

    const res = await changePassword(request, user.authHeaders, {
      currentPassword: "not-the-password",
      newPassword: "Changed1234!",
    });

    expect(res.status()).toBe(400);
    expect(await res.json()).toEqual({
      error: "Current password is incorrect",
    });
    expect((await getMe(request, user.authHeaders)).status()).toBe(200);
  });

  test("other failures return Better Auth's message", async ({ request }) => {
    const user = await seedApiUser(request);

    const res = await changePassword(request, user.authHeaders, {
      currentPassword: user.password,
      newPassword: "x".repeat(129), // over maxPasswordLength in lib/auth.ts
    });

    expect(res.status()).toBe(400);
    expect(await res.json()).toEqual({ error: "Password too long" });
  });
});

test.describe("banned users", () => {
  test("a banned user's token gets 401", async ({ request }) => {
    const user = await seedApiUser(request, { banned: true });

    expect((await getMe(request, user.authHeaders)).status()).toBe(401);
  });

  test("a ban that has expired doesn't block the token", async ({
    request,
  }) => {
    const user = await seedApiUser(request, {
      banned: true,
      banExpiresIn: -60,
    });

    expect((await getMe(request, user.authHeaders)).status()).toBe(200);
  });

  test("banning from the admin panel deletes the user's sessions", async ({
    request,
  }) => {
    const admin = await seedApiUser(request, { role: "admin" });
    const user = await seedApiUser(request);

    const res = await request.post("/api/test-utils/ban-user", {
      headers: admin.authHeaders,
      data: { userId: user.userId },
    });

    expect(res.status()).toBe(200);
    expect(await res.json()).toEqual({ sessions: 0 });
    expect((await getMe(request, user.authHeaders)).status()).toBe(401);
  });
});

// With session.cookieCache (lib/auth.ts) Better Auth serves a request that
// carries a valid session_data cookie without reading the database for up to
// 5 minutes. getApiUser skips that cache, so a ban or a deleted session takes
// effect on the next request.
test.describe("session cookies", () => {
  test("a banned user's cookies stop working at once", async ({
    request,
    playwright,
    baseURL,
  }) => {
    const admin = await seedApiUser(request, { role: "admin" });
    const user = await seedCookieUser(playwright, baseURL);

    try {
      // Control: the cookies, cache cookie included, authenticate until the ban.
      const cookies = (await user.context.storageState()).cookies;
      expect(
        cookies.some(({ name }) => name.endsWith("session_data")),
        "no session_data cookie: is session.cookieCache still enabled?",
      ).toBe(true);
      expect((await getMe(user.context, {})).status()).toBe(200);

      // Deletes the user's sessions as well as banning them.
      const ban = await request.post("/api/test-utils/ban-user", {
        headers: admin.authHeaders,
        data: { userId: user.userId },
      });
      expect(await ban.json()).toEqual({ sessions: 0 });

      expect((await getMe(user.context, {})).status()).toBe(401);
    } finally {
      await user.context.dispose();
    }
  });

  test("a ban is seen although the cookies' session still exists", async ({
    playwright,
    baseURL,
  }) => {
    // Banned after sign-in, so the cached user in the cookie isn't banned.
    const user = await seedCookieUser(playwright, baseURL, { banned: true });

    try {
      expect((await getMe(user.context, {})).status()).toBe(401);
    } finally {
      await user.context.dispose();
    }
  });
});
