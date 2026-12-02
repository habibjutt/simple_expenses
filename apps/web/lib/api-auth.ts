import { auth } from "@/lib/auth";
import type { GuardResult } from "@/lib/plan-guards";

export async function getApiUser(request: Request) {
  // A valid session_data cookie would otherwise be trusted for up to 5 minutes
  // (session.cookieCache in lib/auth.ts) without reading the database, so a
  // user banned or signed out in the meantime would still get through.
  const session = await auth.api.getSession({
    headers: request.headers,
    query: { disableCookieCache: true },
  });
  const user = session?.user;
  if (!user) return null;

  // The admin plugin only stops banned users signing in; a session they
  // already have stays valid, so check the ban (and its expiry) here.
  const banned =
    user.banned &&
    (!user.banExpires || new Date(user.banExpires).getTime() > Date.now());
  return banned ? null : user;
}

const MAX_FUTURE_YEARS = 1;

/**
 * Parse and validate a date string.
 * Returns the Date on success, or a string error message on failure.
 */
export function parseTransactionDate(raw: unknown): Date | string {
  const parsed = new Date(String(raw));
  if (isNaN(parsed.getTime())) {
    return "Invalid date format";
  }

  const maxDate = new Date();
  maxDate.setFullYear(maxDate.getFullYear() + MAX_FUTURE_YEARS);
  if (parsed > maxDate) {
    return `Date cannot be more than ${MAX_FUTURE_YEARS} year in the future`;
  }

  return parsed;
}

export const api = {
  unauthorized: () => Response.json({ error: "Unauthorized" }, { status: 401 }),
  notFound: (message = "Not found") =>
    Response.json({ error: message }, { status: 404 }),
  badRequest: (message: string) =>
    Response.json({ error: message }, { status: 400 }),
  ok: (data: unknown) => Response.json(data),
  created: (data: unknown) => Response.json(data, { status: 201 }),
  /** 403 in the same shape the server actions and export routes return. */
  planLimit: (guard: GuardResult) =>
    Response.json(
      {
        error: guard.reason ?? "Plan limit reached.",
        planLimitReached: true,
        requiredPlan: guard.requiredPlan,
      },
      { status: 403 },
    ),
  noContent: () => new Response(null, { status: 204 }),
  internalError: (message = "Internal server error") =>
    Response.json({ error: message }, { status: 500 }),
};
