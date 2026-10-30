import { getApiUser, api } from "@/lib/api-auth";
import { toApiResponse } from "@/lib/services/errors";
import { createTransaction } from "@/lib/services/transactions";
import { db } from "@/lib/db";

// GET /api/v1/transactions?creditCardId=&bankAccountId=
export async function GET(request: Request) {
  const user = await getApiUser(request);
  if (!user) return api.unauthorized();

  const { searchParams } = new URL(request.url);
  const creditCardId =
    searchParams.get("creditCardId") ?? searchParams.get("cardId") ?? undefined;
  const bankAccountId =
    searchParams.get("bankAccountId") ??
    searchParams.get("accountId") ??
    undefined;
  const month = searchParams.get("month");
  const year = searchParams.get("year");

  // Stored dates are UTC-midnight calendar days, so the month is a UTC window
  let dateFilter = {};
  if (Boolean(month) !== Boolean(year)) {
    return api.badRequest("month and year must be given together");
  }
  if (month && year) {
    // Plain whole numbers only: Number() would read "1e1" as 10
    const plain = /^\d{1,6}$/;
    const m = plain.test(month) ? Number(month) : NaN;
    const y = plain.test(year) ? Number(year) : NaN;
    if (!Number.isInteger(m) || m < 1 || m > 12 || !Number.isInteger(y)) {
      return api.badRequest("month must be 1-12 and year a whole number");
    }
    dateFilter = {
      date: {
        gte: new Date(Date.UTC(y, m - 1, 1)),
        lt: new Date(Date.UTC(y, m, 1)),
      },
    };
  }

  const transactions = await db.transaction.findMany({
    where: creditCardId
      ? {
          creditCardId,
          creditCard: { userId: user.id },
          OR: [{ installmentNumber: null }, { installmentNumber: { gt: 0 } }],
          ...dateFilter,
        }
      : bankAccountId
        ? {
            bankAccountId,
            bankAccount: { userId: user.id },
            OR: [{ installmentNumber: null }, { installmentNumber: { gt: 0 } }],
            ...dateFilter,
          }
        : {
            AND: [
              {
                OR: [
                  { creditCard: { userId: user.id } },
                  { bankAccount: { userId: user.id } },
                ],
              },
              {
                OR: [
                  { installmentNumber: null },
                  { installmentNumber: { gt: 0 } },
                ],
              },
            ],
            ...dateFilter,
          },
    include: {
      creditCard: { select: { name: true, currency: true } },
      bankAccount: { select: { name: true, currency: true } },
    },
    orderBy: { date: "desc" },
  });

  return api.ok(transactions);
}

// POST /api/v1/transactions
// Returns the new transaction; for an installment plan, the parent row.
export async function POST(request: Request) {
  const user = await getApiUser(request);
  if (!user) return api.unauthorized();

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return api.badRequest("Invalid JSON body");
  }

  try {
    return api.created(await createTransaction(user.id, body));
  } catch (error) {
    return toApiResponse(error);
  }
}
