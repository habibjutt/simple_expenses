import { type APIRequestContext, expect } from "@playwright/test";

export interface SeedOptions {
  /** Effective plan for the new user. Defaults to "trial". */
  planState?: "trial" | "free" | "pro" | "premium";
  /** Creates a bank account holding this many transactions dated today. */
  transactionsThisMonth?: number;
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
  const res = await request.post("/api/test-utils/seed-user", {
    data: { ...options, bearerOnly: true },
  });
  expect(res.ok(), `seed-user failed: ${res.status()} ${await res.text()}`).toBe(
    true,
  );
  const body = (await res.json()) as Omit<ApiUser, "authHeaders">;

  return {
    ...body,
    authHeaders: {
      Authorization: `Bearer ${body.token}`,
      "X-Forwarded-For": randomTestIp(),
    },
  };
}

/** An address in the TEST-NET-2 range (RFC 5737), never a real client. */
export function randomTestIp(): string {
  const octet = () => Math.floor(Math.random() * 254) + 1;
  return `198.51.${octet()}.${octet()}`;
}
