import { NextResponse } from "next/server";
import { banUser } from "@/app/api/admin-action";
import { testUtilsBlocked } from "@/app/api/test-utils/guard";
import { db } from "@/lib/db";

/**
 * POST /api/test-utils/ban-user   body: { userId }
 *
 * Bans a user through the admin panel's banUser action, authenticated as the
 * admin whose bearer token is on this request, and returns how many sessions
 * the banned user has left: { sessions }.
 *
 * Off unless ENABLE_TEST_UTILS=1, and always off in production (see ../guard.ts).
 */
export async function POST(request: Request) {
  const blocked = testUtilsBlocked();
  if (blocked) return blocked;

  const { userId } = (await request.json()) as { userId: string };
  await banUser(userId, "Banned by an e2e test");

  const sessions = await db.session.count({ where: { userId } });
  return NextResponse.json({ sessions });
}
