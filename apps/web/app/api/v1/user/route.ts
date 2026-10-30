import { getApiUser, api } from "@/lib/api-auth";
import {
  TooManyAttemptsError,
  deleteAccount,
  getDeleteAccountInfo,
} from "@/lib/services/account";
import { toApiResponse } from "@/lib/services/errors";

// GET /api/v1/user — what deleting the account asks for (password or email)
// and whether a store subscription needs cancelling first
export async function GET(request: Request) {
  const user = await getApiUser(request);
  if (!user) return api.unauthorized();

  try {
    return api.ok(await getDeleteAccountInfo(user.id));
  } catch (error) {
    return toApiResponse(error);
  }
}

// DELETE /api/v1/user — permanently delete the account and all its data.
// Body: { password } for an account with a password, { email } for one without.
export async function DELETE(request: Request) {
  const user = await getApiUser(request);
  if (!user) return api.unauthorized();

  const body = await request.json().catch(() => undefined);

  try {
    await deleteAccount(user.id, body);
    return api.ok({ success: true });
  } catch (error) {
    if (error instanceof TooManyAttemptsError) {
      return Response.json(
        { error: error.message },
        {
          status: 429,
          headers: { "Retry-After": String(error.retryAfterSeconds) },
        },
      );
    }
    return toApiResponse(error);
  }
}
