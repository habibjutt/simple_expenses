import { NextResponse } from "next/server";
import { testUtilsBlocked } from "@/app/api/test-utils/guard";
import { db } from "@/lib/db";

/**
 * GET /api/test-utils/audit-log?userId=...&action=...
 *
 * The audit_log rows for that user and action, newest first, so a test can
 * check that something was recorded.
 *
 * Off unless ENABLE_TEST_UTILS=1, and always off in production (see ../guard.ts).
 */
export async function GET(request: Request) {
  const blocked = testUtilsBlocked();
  if (blocked) return blocked;

  const { searchParams } = new URL(request.url);
  const userId = searchParams.get("userId");
  const action = searchParams.get("action");
  if (!userId || !action) {
    return NextResponse.json(
      { error: "userId and action are required" },
      { status: 400 },
    );
  }
  const rows = await db.audit_log.findMany({
    where: { userId, action },
    orderBy: { createdAt: "desc" },
  });
  return NextResponse.json(rows);
}
