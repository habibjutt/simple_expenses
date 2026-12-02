import { getApiUser, api } from "@/lib/api-auth";
import {
  PlanChangeError,
  changeSubscriptionPlan,
  isPlanKey,
} from "@/lib/services/billing";

// POST /api/v1/billing/change-plan   { planKey }
export async function POST(request: Request) {
  const user = await getApiUser(request);
  if (!user) return api.unauthorized();

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return api.badRequest("Invalid JSON body");
  }

  const planKey = (body as Record<string, unknown> | null)?.planKey;
  if (!isPlanKey(planKey)) {
    return api.badRequest(
      "planKey must be one of pro-monthly, pro-yearly, premium-monthly, premium-yearly",
    );
  }

  try {
    const result = await changeSubscriptionPlan(user.id, planKey);
    return api.ok({ ok: true, ...result });
  } catch (err) {
    if (err instanceof PlanChangeError) {
      return Response.json(
        {
          error: err.message,
          ...(err.provider ? { provider: err.provider } : {}),
        },
        { status: err.status },
      );
    }
    throw err;
  }
}
