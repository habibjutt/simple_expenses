import { getApiUser, api } from "@/lib/api-auth";
import { validateUserCategory } from "@/lib/category-validation";
import { sanitizeString, sanitizeOptional } from "@/lib/sanitize";
import { toApiResponse } from "@/lib/services/errors";
import {
  asRecord,
  assertAccountCanChange,
  assertCardCanChange,
  assertNotTransferCategory,
  parseAmount,
  parseDay,
} from "@/lib/services/transactions";
import { db } from "@/lib/db";
import { checkCanAddTransaction, withUserPlanLock } from "@/lib/plan-guards";

/** Most installments a purchase can be split into. */
const MAX_INSTALLMENTS = 60;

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

  const dateFilter =
    month && year
      ? {
          date: {
            gte: new Date(Number(year), Number(month) - 1, 1),
            lt: new Date(Number(year), Number(month), 1),
          },
        }
      : {};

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
export async function POST(request: Request) {
  const user = await getApiUser(request);
  if (!user) return api.unauthorized();

  // Plan limit check before validation, as in the createTransaction action
  const guard = await checkCanAddTransaction(user.id);
  if (!guard.allowed) return api.planLimit(guard);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return api.badRequest("Invalid JSON body");
  }

  let fields: Record<string, unknown>;
  try {
    fields = asRecord(body);
  } catch (error) {
    return toApiResponse(error);
  }
  const { name, amount, date, category, notes, creditCardId, bankAccountId } =
    fields;
  const { installments, type } = fields;

  if (!name || amount == null || !date || !category)
    return api.badRequest("name, amount, date, and category are required");
  if (!creditCardId && !bankAccountId)
    return api.badRequest("Either creditCardId or bankAccountId is required");
  if (creditCardId && bankAccountId)
    return api.badRequest("Cannot use both creditCardId and bankAccountId");

  let amt: number;
  let parsedDate: Date;
  try {
    amt = parseAmount(amount);
    parsedDate = parseDay(date);
  } catch (error) {
    return toApiResponse(error);
  }

  if (typeof name !== "string" || name.length > 255)
    return api.badRequest("name must be text of at most 255 characters");
  if (typeof category !== "string")
    return api.badRequest("category must be text");
  if (notes != null && (typeof notes !== "string" || notes.length > 500))
    return api.badRequest("notes must be text of at most 500 characters");
  const cleanName = sanitizeString(name);
  const cleanCategory = sanitizeString(category);
  if (!cleanName) return api.badRequest("name is required");
  try {
    assertNotTransferCategory(cleanCategory);
  } catch (error) {
    return toApiResponse(error);
  }
  if (type === "transfer")
    return api.badRequest(
      "Use /api/v1/transactions/transfer to move money between accounts",
    );

  // The sign of the amount decides the type (expense positive, income
  // negative), whatever the client sends
  const txType = amt < 0 ? "income" : "expense";

  const numInstallments = installments == null ? 1 : Number(installments);
  if (
    !Number.isInteger(numInstallments) ||
    numInstallments < 1 ||
    numInstallments > MAX_INSTALLMENTS
  )
    return api.badRequest(
      `installments must be a whole number from 1 to ${MAX_INSTALLMENTS}`,
    );

  const catCheck = await validateUserCategory(user.id, cleanCategory, txType);
  if (!catCheck.valid) return api.badRequest(catCheck.error!);

  // Parallel requests all pass the check above before any of them inserts, and
  // would all read the same balance, so everything from here on runs under the
  // user's plan lock: check again, read the account, write.
  return withUserPlanLock(user.id, async (lock) => {
    const { tx } = lock;

    const lockedGuard = await checkCanAddTransaction(user.id, lock);
    if (!lockedGuard.allowed) return api.planLimit(lockedGuard);

    if (creditCardId) {
      const creditCard = await tx.credit_card.findFirst({
        where: { id: String(creditCardId), userId: user.id },
      });
      if (!creditCard) return api.notFound("Credit card not found");

      // An expense can't take the available balance below 0, cashback can't
      // take it above the limit
      try {
        assertCardCanChange(creditCard, amt);
      } catch (error) {
        return toApiResponse(error);
      }

      if (numInstallments > 1) {
        const installmentAmount = amt / numInstallments;
        const transactionDate = parsedDate;
        const currentDay = transactionDate.getDate();
        const firstBillingMonth = new Date(transactionDate);
        if (currentDay >= creditCard.billGenerationDate) {
          firstBillingMonth.setMonth(firstBillingMonth.getMonth() + 1);
        }
        firstBillingMonth.setDate(creditCard.billGenerationDate);

        const parentTransaction = await tx.transaction.create({
          data: {
            name: `${cleanName} (${numInstallments} installments)`,
            amount: amt,
            date: transactionDate,
            category: cleanCategory,
            type: txType,
            notes: sanitizeOptional(notes),
            installments: numInstallments,
            creditCardId: String(creditCardId),
            installmentNumber: 0,
          },
        });

        for (let i = 1; i <= numInstallments; i++) {
          const installmentDate = new Date(firstBillingMonth);
          installmentDate.setMonth(installmentDate.getMonth() + (i - 1));
          await tx.transaction.create({
            data: {
              name: `${cleanName} (${i}/${numInstallments})`,
              amount: installmentAmount,
              date: installmentDate,
              category: cleanCategory,
              type: txType,
              notes: sanitizeOptional(notes),
              installments: numInstallments,
              parentTransactionId: parentTransaction.id,
              installmentNumber: i,
              creditCardId: String(creditCardId),
            },
          });
        }
        await tx.credit_card.update({
          where: { id: String(creditCardId) },
          data: { availableBalance: { decrement: amt } },
        });
        return api.created({
          id: parentTransaction.id,
          message: "Installment plan created",
        });
      } else {
        const newTx = await tx.transaction.create({
          data: {
            name: cleanName,
            amount: amt,
            date: parsedDate,
            category: cleanCategory,
            type: txType,
            notes: sanitizeOptional(notes),
            installments: numInstallments,
            creditCardId: String(creditCardId),
          },
        });
        await tx.credit_card.update({
          where: { id: String(creditCardId) },
          data: { availableBalance: { decrement: amt } },
        });
        return api.created(newTx);
      }
    } else {
      const bankAccount = await tx.bank_account.findFirst({
        where: { id: String(bankAccountId), userId: user.id },
      });
      if (!bankAccount) return api.notFound("Bank account not found");

      try {
        assertAccountCanChange(bankAccount, amt);
      } catch (error) {
        return toApiResponse(error);
      }

      const newTx = await tx.transaction.create({
        data: {
          name: cleanName,
          amount: amt,
          date: parsedDate,
          category: cleanCategory,
          type: txType,
          notes: sanitizeOptional(notes),
          installments: numInstallments,
          bankAccountId: String(bankAccountId),
        },
      });
      await tx.bank_account.update({
        where: { id: String(bankAccountId) },
        data: { currentBalance: { decrement: amt } },
      });
      return api.created(newTx);
    }
  });
}
