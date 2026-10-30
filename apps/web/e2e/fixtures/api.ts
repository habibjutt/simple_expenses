import {
  type APIRequestContext,
  type PlaywrightWorkerArgs,
  expect,
} from "@playwright/test";

export interface SeedOptions {
  /** Effective plan for the new user. Defaults to "trial". */
  planState?: "trial" | "free" | "pro" | "premium";
  /** Creates a bank account holding this many transactions dated today. */
  transactionsThisMonth?: number;
  /** Defaults to "user". */
  role?: "user" | "admin";
  /** Bans the user after signing in, so the token belongs to a banned user. */
  banned?: boolean;
  /** With `banned`: seconds until the ban lifts, negative if it already has. */
  banExpiresIn?: number;
}

export interface ApiUser {
  userId: string;
  email: string;
  password: string;
  token: string;
  /** Headers for authenticated v1 requests. */
  authHeaders: Record<string, string>;
}

/**
 * Creates a pre-verified user through the seed-user test route and returns a
 * bearer token for it, without going through the rate-limited login.
 *
 * authHeaders also carries a unique X-Forwarded-For so each test user gets its
 * own bucket in proxy.ts's per-IP rate limiter instead of every test sharing
 * localhost's.
 */
export async function seedApiUser(
  request: APIRequestContext,
  options: SeedOptions = {},
): Promise<ApiUser> {
  const body = await postSeedUser(request, { ...options, bearerOnly: true });

  return {
    ...body,
    authHeaders: {
      Authorization: `Bearer ${body.token}`,
      "X-Forwarded-For": randomTestIp(),
    },
  };
}

/**
 * Like seedApiUser, but signs the user in the way a browser does: the session
 * cookies, including Better Auth's cookie cache (session_data), go into the
 * returned context's cookie jar and are sent with every request it makes, each
 * from its own X-Forwarded-For. Use that context, not the test's `request`,
 * to call v1 as the user, and dispose it when done.
 */
export async function seedCookieUser(
  playwright: PlaywrightWorkerArgs["playwright"],
  baseURL: string | undefined,
  options: SeedOptions = {},
): Promise<Omit<ApiUser, "authHeaders"> & { context: APIRequestContext }> {
  const context = await playwright.request.newContext({
    baseURL,
    extraHTTPHeaders: { "X-Forwarded-For": randomTestIp() },
  });
  try {
    return { ...(await postSeedUser(context, options)), context };
  } catch (error) {
    await context.dispose();
    throw error;
  }
}

async function postSeedUser(
  request: APIRequestContext,
  data: SeedOptions & { bearerOnly?: boolean },
): Promise<Omit<ApiUser, "authHeaders">> {
  const res = await request.post("/api/test-utils/seed-user", { data });
  // The routes under test-utils answer 404 unless the server has ENABLE_TEST_UTILS=1.
  const hint = res.status() === 404 ? " (is ENABLE_TEST_UTILS=1 set?)" : "";
  expect(
    res.ok(),
    `seed-user failed: ${res.status()} ${await res.text()}${hint}`,
  ).toBe(true);
  return res.json();
}

/** An address in the TEST-NET-2 range (RFC 5737), never a real client. */
export function randomTestIp(): string {
  const octet = () => Math.floor(Math.random() * 254) + 1;
  return `198.51.${octet()}.${octet()}`;
}
