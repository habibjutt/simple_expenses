import { getApiUser, api } from "@/lib/api-auth";
import { completeOnboarding } from "@/lib/services/onboarding";
import { toApiResponse } from "@/lib/services/errors";

// POST /api/v1/user/onboarding  { currency? }
// Marks the first-run setup done (and sets the preferred currency, if given).
// Calling it again is fine.
export async function POST(request: Request) {
  const user = await getApiUser(request);
  if (!user) return api.unauthorized();

  let body: unknown = {};
  const text = await request.text();
  if (text.trim() !== "") {
    try {
      body = JSON.parse(text);
    } catch {
      return api.badRequest("Invalid JSON body");
    }
  }
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return api.badRequest("Body must be a JSON object");
  }

  try {
    return api.ok(
      await completeOnboarding(user.id, body as { currency?: unknown }),
    );
  } catch (error) {
    return toApiResponse(error);
  }
}
