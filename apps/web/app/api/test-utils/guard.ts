/**
 * Gate for every route under app/api/test-utils/. Those routes create users,
 * hand out session tokens for any role and ban accounts, so each handler must
 * start with:
 *
 *   const blocked = testUtilsBlocked();
 *   if (blocked) return blocked;
 *
 * - NODE_ENV=production: 403, whatever else is set.
 * - Otherwise they are off unless ENABLE_TEST_UTILS=1: a 404, as if the route
 *   didn't exist. Opt-in because `next dev` can be reachable from the network
 *   (docker-compose.dev.yml publishes port 3000). Servers started by
 *   playwright.config.ts get the flag; a dev server started by hand needs it
 *   in apps/web/.env.local.
 *
 * The flag is read from process.env on every request, not through lib/env.ts,
 * because it is test tooling rather than app configuration.
 */
export function testUtilsBlocked(): Response | null {
  if (process.env.NODE_ENV === "production") {
    return Response.json({ error: "Forbidden" }, { status: 403 });
  }
  if (process.env.ENABLE_TEST_UTILS !== "1") {
    return Response.json({ error: "Not found" }, { status: 404 });
  }
  return null;
}
