import { test, expect, type APIRequestContext } from "@playwright/test";
import { seedApiUser, seedCookieUser, randomTestIp } from "../fixtures/api";

// The admin backup holds every user's data, so it takes a cookie session that
// signed in within the last 10 minutes (SEC-14), and logs each download.

const BACKUP = "/api/v1/admin/backup";

async function ageSession(
  request: APIRequestContext,
  token: string,
  minutes: number,
) {
  const res = await request.post("/api/test-utils/age-session", {
    data: { token, minutes },
    headers: { "X-Forwarded-For": randomTestIp() },
  });
  expect(res.status()).toBe(200);
  expect((await res.json()).aged).toBe(1);
}

async function expectAuditRows(
  request: APIRequestContext,
  userId: string,
  count: number,
) {
  const logs = await request.get(
    `/api/test-utils/audit-log?userId=${userId}&action=admin.backup_downloaded`,
    { headers: { "X-Forwarded-For": randomTestIp() } },
  );
  expect(await logs.json()).toHaveLength(count);
}

test.describe("admin backup", () => {
  test("a bearer token is refused, even an admin's", async ({ request }) => {
    const admin = await seedApiUser(request, { role: "admin" });

    const res = await request.get(BACKUP, { headers: admin.authHeaders });

    expect(res.status()).toBe(403);
    expect((await res.json()).error).toMatch(/browser session/i);
  });

  test("an empty Authorization header is refused too", async ({ request }) => {
    const admin = await seedApiUser(request, { role: "admin" });
    const res = await request.get(BACKUP, {
      headers: { Authorization: "", "X-Forwarded-For": randomTestIp() },
    });
    expect(res.status()).toBe(403);
    expect(admin.userId).toBeTruthy();
  });

  test("HEAD is a 405 and records nothing", async ({
    playwright,
    baseURL,
    request,
  }) => {
    const admin = await seedCookieUser(playwright, baseURL, { role: "admin" });
    try {
      const res = await admin.context.head(BACKUP);
      expect(res.status()).toBe(405);
      await expectAuditRows(request, admin.userId, 0);
    } finally {
      await admin.context.dispose();
    }
  });

  test("if the download can't be recorded, nothing is sent (503)", async ({
    playwright,
    baseURL,
    request,
  }) => {
    const admin = await seedCookieUser(playwright, baseURL, { role: "admin" });
    try {
      const res = await admin.context.get(BACKUP, {
        headers: { "x-test-fail-audit": "1" },
      });
      expect(res.status()).toBe(503);
      expect((await res.json()).error).toMatch(/record the download/i);
      await expectAuditRows(request, admin.userId, 0);
    } finally {
      await admin.context.dispose();
    }
  });

  test("no session is a 401", async ({ request }) => {
    const res = await request.get(BACKUP, {
      headers: { "X-Forwarded-For": randomTestIp() },
    });
    expect(res.status()).toBe(401);
  });

  test("a non-admin cookie session is a 403", async ({
    playwright,
    baseURL,
  }) => {
    const user = await seedCookieUser(playwright, baseURL);
    try {
      const res = await user.context.get(BACKUP);
      expect(res.status()).toBe(403);
      expect((await res.json()).error).toBe("Forbidden");
    } finally {
      await user.context.dispose();
    }
  });

  test("an admin whose sign-in is older than 10 minutes must sign in again", async ({
    playwright,
    baseURL,
    request,
  }) => {
    const admin = await seedCookieUser(playwright, baseURL, { role: "admin" });
    try {
      await ageSession(request, admin.token, 11);

      const res = await admin.context.get(BACKUP);

      expect(res.status()).toBe(403);
      expect((await res.json()).error).toMatch(/sign in again/i);
    } finally {
      await admin.context.dispose();
    }
  });

  test("a fresh admin cookie session downloads the backup and it is logged", async ({
    playwright,
    baseURL,
    request,
  }) => {
    const admin = await seedCookieUser(playwright, baseURL, { role: "admin" });
    try {
      const res = await admin.context.get(BACKUP, {
        headers: { "User-Agent": "admin-backup-e2e" },
      });

      expect(res.status()).toBe(200);
      expect(res.headers()["content-disposition"]).toMatch(/^attachment;/);
      const backup = await res.json();
      expect(backup.version).toBe("1");
      expect(backup.data.users.length).toBeGreaterThan(0);

      const logs = await request.get(
        `/api/test-utils/audit-log?userId=${admin.userId}&action=admin.backup_downloaded`,
        { headers: { "X-Forwarded-For": randomTestIp() } },
      );
      const rows = await logs.json();
      expect(rows).toHaveLength(1);
      expect(rows[0].userAgent).toBe("admin-backup-e2e");
      expect(rows[0].ipAddress).toBeTruthy();
      expect(rows[0].metadata.rowCounts.users).toBe(backup.data.users.length);
    } finally {
      await admin.context.dispose();
    }
  });
});
