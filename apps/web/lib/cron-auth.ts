import { env } from "@/lib/env";

/**
 * Vercel Cron sends `Authorization: Bearer <CRON_SECRET>` when the variable is
 * set. Fails closed: with no secret configured every request is rejected, so
 * `Bearer undefined` can't trigger a job.
 */
export function isCronAuthorized(request: Request) {
  const secret = env.CRON_SECRET;
  return (
    !!secret && request.headers.get("authorization") === `Bearer ${secret}`
  );
}
