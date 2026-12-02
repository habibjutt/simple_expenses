import { NextResponse } from "next/server";
import { testUtilsBlocked } from "@/app/api/test-utils/guard";
import { db } from "@/lib/db";

/**
 * POST /api/test-utils/age-session   body: { token, minutes }
 *
 * Moves a session's createdAt back by `minutes`, so a test can check what a
 * route does for a sign-in that is no longer fresh. `token` is the session
 * token seed-user returns. Answers { aged: 1 }, or { aged: 0 } if no session
 * has that token.
 *
 * Off unless ENABLE_TEST_UTILS=1, and always off in production (see ../guard.ts).
 */
export async function POST(request: Request) {
  const blocked = testUtilsBlocked();
  if (blocked) return blocked;

  const { token, minutes } = (await request.json()) as {
    token: string;
    minutes: number;
  };
  if (typeof token !== "string" || typeof minutes !== "number") {
    return NextResponse.json(
      { error: "token (string) and minutes (number) are required" },
      { status: 400 },
    );
  }
  const { count } = await db.session.updateMany({
    where: { token },
    data: { createdAt: new Date(Date.now() - minutes * 60_000) },
  });
  return NextResponse.json({ aged: count });
}
