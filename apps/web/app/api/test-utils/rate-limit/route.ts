import { NextResponse } from "next/server";
import { testUtilsBlocked } from "@/app/api/test-utils/guard";
import { db } from "@/lib/db";

/**
 * Better Auth's stored rate-limit buckets (the `rateLimit` option in
 * lib/auth.ts). A bucket's key is "<client ip>|<auth path>", e.g.
 * "198.51.100.7|/sign-in/email".
 *
 * GET /api/test-utils/rate-limit?key=<key>
 *   Returns { key, count, lastRequest } for the bucket, or null if Better Auth
 *   hasn't recorded a request for that key.
 *
 * PUT /api/test-utils/rate-limit   body: { key, count }
 *   Sets the bucket's count, with its window starting now, so a test can use
 *   up a limit without sending every request.
 *
 * Off unless ENABLE_TEST_UTILS=1, and always off in production (see ../guard.ts).
 */
export async function GET(request: Request) {
  const blocked = testUtilsBlocked();
  if (blocked) return blocked;

  const key = new URL(request.url).searchParams.get("key") ?? "";
  const row = await db.rateLimit.findUnique({ where: { key } });

  return NextResponse.json(
    row && {
      key: row.key,
      count: row.count,
      lastRequest: Number(row.lastRequest),
    },
  );
}

export async function PUT(request: Request) {
  const blocked = testUtilsBlocked();
  if (blocked) return blocked;

  const { key, count } = (await request.json()) as {
    key: string;
    count: number;
  };
  const lastRequest = BigInt(Date.now());

  await db.rateLimit.upsert({
    where: { key },
    create: { key, count, lastRequest },
    update: { count, lastRequest },
  });

  return new Response(null, { status: 204 });
}
