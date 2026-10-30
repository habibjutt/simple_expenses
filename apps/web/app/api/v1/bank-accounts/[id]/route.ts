import { getApiUser, api } from "@/lib/api-auth";
import { db } from "@/lib/db";
import {
  deleteBankAccount,
  updateBankAccount,
} from "@/lib/services/bank-accounts";
import { toApiResponse } from "@/lib/services/errors";

// GET /api/v1/bank-accounts/:id
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getApiUser(request);
  if (!user) return api.unauthorized();

  const { id } = await params;

  const account = await db.bank_account.findFirst({
    where: { id, userId: user.id },
    include: {
      transactions: {
        where: {
          OR: [{ installmentNumber: null }, { installmentNumber: { gt: 0 } }],
        },
        orderBy: { date: "desc" },
        take: 50,
      },
    },
  });

  if (!account) return api.notFound("Bank account not found");

  return api.ok(account);
}

// PUT /api/v1/bank-accounts/:id
export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getApiUser(request);
  if (!user) return api.unauthorized();

  const { id } = await params;

  // An unreadable body is reported by the service, once it knows the account exists
  const body = await request.json().catch(() => undefined);

  try {
    return api.ok(await updateBankAccount(user.id, id, body));
  } catch (error) {
    return toApiResponse(error);
  }
}

// DELETE /api/v1/bank-accounts/:id
export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getApiUser(request);
  if (!user) return api.unauthorized();

  const { id } = await params;

  try {
    await deleteBankAccount(user.id, id);
    return api.noContent();
  } catch (error) {
    return toApiResponse(error);
  }
}
