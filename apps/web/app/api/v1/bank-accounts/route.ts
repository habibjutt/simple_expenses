import { getApiUser, api } from "@/lib/api-auth";
import { db } from "@/lib/db";
import { createBankAccount } from "@/lib/services/bank-accounts";
import { toApiResponse } from "@/lib/services/errors";

// GET /api/v1/bank-accounts
export async function GET(request: Request) {
  const user = await getApiUser(request);
  if (!user) return api.unauthorized();

  const accounts = await db.bank_account.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
  });

  return api.ok(accounts);
}

// POST /api/v1/bank-accounts
export async function POST(request: Request) {
  const user = await getApiUser(request);
  if (!user) return api.unauthorized();

  // An unreadable body is reported by the service, after its plan limit check
  const body = await request.json().catch(() => undefined);

  try {
    return api.created(await createBankAccount(user.id, body));
  } catch (error) {
    return toApiResponse(error);
  }
}
