import { getApiUser, api } from "@/lib/api-auth";
import { db } from "@/lib/db";
import { createCreditCard } from "@/lib/services/credit-cards";
import { toApiResponse } from "@/lib/services/errors";

// GET /api/v1/credit-cards
export async function GET(request: Request) {
  const user = await getApiUser(request);
  if (!user) return api.unauthorized();

  const cards = await db.credit_card.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
  });

  return api.ok(cards);
}

// POST /api/v1/credit-cards
export async function POST(request: Request) {
  const user = await getApiUser(request);
  if (!user) return api.unauthorized();

  // An unreadable body is reported by the service, after its plan limit check
  const body = await request.json().catch(() => undefined);

  try {
    return api.created(await createCreditCard(user.id, body));
  } catch (error) {
    return toApiResponse(error);
  }
}
