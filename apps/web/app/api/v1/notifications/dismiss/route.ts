import { getApiUser, api } from "@/lib/api-auth";
import {
  dismissAllNotifications,
  dismissNotification,
} from "@/lib/services/notifications";
import { toApiResponse, ValidationError } from "@/lib/services/errors";

// POST /api/v1/notifications/dismiss
// Body { id } marks one bill notification as read (id is a bill's
// notificationKey); { all: true } marks every bill currently showing.
// 200 { success: true }; 400 for a bad body; 404 if the id isn't the user's.
export async function POST(request: Request) {
  const user = await getApiUser(request);
  if (!user) return api.unauthorized();

  try {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      throw new ValidationError("Invalid JSON body");
    }
    if (typeof body !== "object" || body === null || Array.isArray(body)) {
      throw new ValidationError("Invalid JSON body");
    }
    const { id, all } = body as { id?: unknown; all?: unknown };

    if (id !== undefined && all !== undefined) {
      throw new ValidationError("Send either id or all, not both");
    }
    if (all !== undefined) {
      if (all !== true) throw new ValidationError("all must be true");
      await dismissAllNotifications(user.id);
    } else if (id !== undefined) {
      await dismissNotification(user.id, id);
    } else {
      throw new ValidationError("Send { id } or { all: true }");
    }
    return api.ok({ success: true });
  } catch (error) {
    return toApiResponse(error);
  }
}
