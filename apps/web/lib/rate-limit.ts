/**
 * In-memory sliding-window rate limiter for API routes.
 *
 * Uses a Map of timestamps per key. Each request appends the current time;
 * expired entries are pruned on every check. This works well for single-
 * instance and Vercel Edge deployments where the isolate stays warm for a
 * period. For multi-region or high-scale setups, swap to Upstash Redis.
 */

interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  limit: number;
  retryAfterSeconds: number;
}

interface RateLimitConfig {
  /** Maximum requests allowed inside the window. */
  max: number;
  /** Window duration in seconds. */
  windowSeconds: number;
}

const store = new Map<string, number[]>();

// Periodic cleanup to prevent memory leaks (every 60 s, drop stale keys)
const CLEANUP_INTERVAL_MS = 60_000;
let lastCleanup = Date.now();

function cleanup(now: number, windowMs: number) {
  if (now - lastCleanup < CLEANUP_INTERVAL_MS) return;
  lastCleanup = now;

  for (const [key, timestamps] of store) {
    const valid = timestamps.filter((t) => now - t < windowMs);
    if (valid.length === 0) {
      store.delete(key);
    } else {
      store.set(key, valid);
    }
  }
}

export function rateLimit(
  key: string,
  config: RateLimitConfig,
): RateLimitResult {
  const now = Date.now();
  const windowMs = config.windowSeconds * 1000;

  cleanup(now, windowMs);

  const timestamps = (store.get(key) ?? []).filter((t) => now - t < windowMs);

  if (timestamps.length >= config.max) {
    const oldestInWindow = timestamps[0];
    const retryAfterSeconds = Math.ceil(
      (oldestInWindow + windowMs - now) / 1000,
    );
    return {
      allowed: false,
      remaining: 0,
      limit: config.max,
      retryAfterSeconds: Math.max(1, retryAfterSeconds),
    };
  }

  timestamps.push(now);
  store.set(key, timestamps);

  return {
    allowed: true,
    remaining: config.max - timestamps.length,
    limit: config.max,
    retryAfterSeconds: 0,
  };
}

// ── Pre-defined tiers ────────────────────────────────────────────────
/** Read operations (GET): 120 req / 60 s per IP */
export const READ_LIMIT: RateLimitConfig = { max: 120, windowSeconds: 60 };

/** Write operations (POST/PUT/PATCH/DELETE): 40 req / 60 s per IP */
export const WRITE_LIMIT: RateLimitConfig = { max: 40, windowSeconds: 60 };

/** Expensive operations (exports, reports): 10 req / 60 s per IP */
export const EXPENSIVE_LIMIT: RateLimitConfig = { max: 10, windowSeconds: 60 };

// ── Per-email limit for routes that send mail ────────────────────────
/** Emails of one kind (resend-verification, forgot-password) to one address: 3 per hour. */
export const EMAIL_SEND_LIMIT: RateLimitConfig = {
  max: 3,
  windowSeconds: 3600,
};

/**
 * Counts a request that may send mail to `email` against EMAIL_SEND_LIMIT, on
 * top of the per-IP limits, so rotating the client IP can't flood one inbox.
 *
 * Stored in the same `rateLimit` table Better Auth uses (so it is shared by
 * every server instance and survives restarts), under the key
 * "email|<scope>|<sha-256 of the lowercased email>". The request counts whether
 * or not the email is registered, so being limited says nothing about whether
 * it is. The count is one atomic upsert; the window starts at the first
 * request and the count starts again once it has passed.
 *
 * db is imported here, not at the top, because proxy.ts imports this module
 * and shouldn't pull in the database client.
 */
export async function rateLimitByEmail(
  scope: string,
  email: string,
  config: RateLimitConfig = EMAIL_SEND_LIMIT,
): Promise<RateLimitResult> {
  const [{ db }, { createHash, randomUUID }] = await Promise.all([
    import("@/lib/db"),
    import("node:crypto"),
  ]);
  const key = `email|${scope}|${createHash("sha256").update(email.trim().toLowerCase()).digest("hex")}`;
  const now = Date.now();
  const windowMs = config.windowSeconds * 1000;

  const [row] = await db.$queryRaw<{ count: number; lastRequest: bigint }[]>`
    INSERT INTO "rateLimit" ("id", "key", "count", "lastRequest")
    VALUES (${randomUUID()}, ${key}, 1, ${now}::bigint)
    ON CONFLICT ("key") DO UPDATE SET
      "count" = CASE WHEN ${now}::bigint - "rateLimit"."lastRequest" >= ${windowMs}::bigint
        THEN 1 ELSE "rateLimit"."count" + 1 END,
      "lastRequest" = CASE WHEN ${now}::bigint - "rateLimit"."lastRequest" >= ${windowMs}::bigint
        THEN ${now}::bigint ELSE "rateLimit"."lastRequest" END
    RETURNING "count", "lastRequest"`;

  if (row.count <= config.max) {
    return {
      allowed: true,
      remaining: config.max - row.count,
      limit: config.max,
      retryAfterSeconds: 0,
    };
  }
  return {
    allowed: false,
    remaining: 0,
    limit: config.max,
    retryAfterSeconds: Math.max(
      1,
      Math.ceil((Number(row.lastRequest) + windowMs - now) / 1000),
    ),
  };
}
