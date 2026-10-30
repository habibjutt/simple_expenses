import { isAPIError } from "better-auth/api";
import { getApiUser, api } from "@/lib/api-auth";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";

// POST /api/v1/auth/change-password
export async function POST(request: Request) {
  const user = await getApiUser(request);
  if (!user) return api.unauthorized();

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return api.badRequest("Invalid JSON body");
  }

  const { currentPassword, newPassword } = body as Record<string, unknown>;
  if (!currentPassword || !newPassword)
    return api.badRequest("currentPassword and newPassword are required");

  if (typeof newPassword !== "string" || newPassword.length < 8)
    return api.badRequest("New password must be at least 8 characters");

  let token: string | null;
  try {
    // Signs out every device, as web does. That includes this session, so
    // the caller must switch to the new session's token returned below.
    ({ token } = await auth.api.changePassword({
      body: {
        currentPassword: String(currentPassword),
        newPassword: String(newPassword),
        revokeOtherSessions: true,
      },
      headers: request.headers,
    }));
  } catch (error) {
    if (!isAPIError(error)) throw error;
    return api.badRequest(
      error.body?.code === "INVALID_PASSWORD"
        ? "Current password is incorrect"
        : error.message,
    );
  }

  // Same as recordPasswordChanged in app/api/user-action.ts
  await db.user.update({
    where: { id: user.id },
    data: { passwordChangedAt: new Date() },
  });

  return api.ok({ success: true, token });
}
