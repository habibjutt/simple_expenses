"use server";

import { db } from "@/lib/db";
import { revalidatePath } from "next/cache";
import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import {
  CreateTransactionSchema,
  CreateTransferSchema,
} from "@/lib/validations/transaction";
import type { ActionResult } from "@/lib/validations";
import { checkCanAddTransaction, withUserPlanLock } from "@/lib/plan-guards";
import { validateUserCategory } from "@/lib/category-validation";
import { toActionError } from "@/lib/services/errors";
import {
  assertNotTransferCategory,
  createTransfer as createTransferService,
  deleteTransaction as deleteTransactionService,
  parseAmount,
  updateTransaction as updateTransactionService,
} from "@/lib/services/transactions";

// Compute the next recurrence date from a base date + frequency
function computeNextRecurDate(from: Date, frequency: string): Date {
  const next = new Date(from);
  switch (frequency) {
    case "daily":
      next.setDate(next.getDate() + 1);
      break;
    case "weekly":
      next.setDate(next.getDate() + 7);
      break;
    case "monthly":
      next.setMonth(next.getMonth() + 1);
      break;
    case "yearly":
      next.setFullYear(next.getFullYear() + 1);
      break;
  }
  return next;
}

export async function createTransaction(
  formData: FormData,
): Promise<ActionResult> {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session?.user?.id) {
    throw new Error("Unauthorized");
  }

  // Plan limit check
  const guard = await checkCanAddTransaction(session.user.id);
  if (!guard.allowed) {
    return {
      error: guard.reason ?? "Plan limit reached.",
      planLimitReached: true,
      requiredPlan: guard.requiredPlan,
    };
  }

  const parse = CreateTransactionSchema.safeParse({
    name: formData.get("name"),
    amount: formData.get("amount"),
    date: formData.get("date"),
    category: formData.get("category"),
    notes: (formData.get("notes") as string) || null,
    creditCardId: (formData.get("creditCardId") as string) || null,
    bankAccountId: (formData.get("bankAccountId") as string) || null,
    installments: formData.get("installments") || "1",
    isRecurring: formData.get("isRecurring") === "true",
    recurringFrequency: (formData.get("recurringFrequency") as string) || null,
    recurringEndDate: (formData.get("recurringEndDate") as string) || null,
  });
  if (!parse.success) {
    return { error: parse.error.issues[0].message };
  }
  const {
    name,
    amount,
    date,
    category,
    notes,
    creditCardId,
    bankAccountId,
    installments,
    isRecurring,
    recurringFrequency,
    recurringEndDate,
  } = parse.data;

  // Not finite, or absurdly large; and the category only transfers use
  try {
    parseAmount(amount);
    assertNotTransferCategory(category);
  } catch (error) {
    return toActionError(error);
  }

  const txType = amount < 0 ? "income" : "expense";
  const catCheck = await validateUserCategory(
    session.user.id,
    category,
    txType,
  );
  if (!catCheck.valid) {
    return { error: catCheck.error! };
  }

  if (isRecurring && !recurringFrequency) {
    return { error: "Please select a recurring frequency" };
  }

  if (!creditCardId && !bankAccountId) {
    throw new Error("Either credit card or bank account must be selected");
  }

  if (creditCardId && bankAccountId) {
    throw new Error(
      "Cannot use both credit card and bank account for the same transaction",
    );
  }

  // Compute nextRecurDate for recurring transactions
  const transactionDate = new Date(date);
  const nextRecurDate =
    isRecurring && recurringFrequency
      ? computeNextRecurDate(transactionDate, recurringFrequency)
      : null;

  // Parallel requests all pass the check above before any of them inserts, and
  // would all read the same balance, so everything from here on runs under the
  // user's plan lock: check again, read the account, write.
  const refused = await withUserPlanLock(session.user.id, async (lock) => {
    const { tx } = lock;

    const lockedGuard = await checkCanAddTransaction(session.user.id, lock);
    if (!lockedGuard.allowed) {
      return {
        error: lockedGuard.reason ?? "Plan limit reached.",
        planLimitReached: true,
        requiredPlan: lockedGuard.requiredPlan,
      };
    }

    if (creditCardId) {
      // Verify the credit card belongs to the user
      const creditCard = await tx.credit_card.findFirst({
        where: {
          id: creditCardId,
          userId: session.user.id,
        },
      });

      if (!creditCard) {
        throw new Error("Credit card not found or unauthorized");
      }

      // For expenses (positive amounts), reduce available balance
      // For income (negative amounts like cashback), increase available balance
      const newAvailableBalance = creditCard.availableBalance - amount;

      // Only check credit limit for expenses (positive amounts)
      if (amount > 0 && newAvailableBalance < 0) {
        throw new Error(
          `Insufficient credit limit. Available: ${creditCard.availableBalance}, Requested: ${amount}`,
        );
      }

      // Ensure available balance doesn't exceed card limit when receiving income
      if (amount < 0 && newAvailableBalance > creditCard.cardLimit) {
        throw new Error(
          `Cashback would exceed card limit. Current available: ${creditCard.availableBalance}, Card limit: ${creditCard.cardLimit}`,
        );
      }

      // If installments > 1, create multiple transactions spread across billing cycles
      if (installments > 1) {
        const installmentAmount = amount / installments;
        const txDate = new Date(date);

        // Calculate billing cycle start based on billGenerationDate
        const currentDay = txDate.getDate();
        const billGenerationDate = creditCard.billGenerationDate;

        // Determine the first billing cycle this transaction belongs to.
        // Transactions AFTER the bill generation date go to the NEXT month's cycle;
        // transactions ON or BEFORE the bill generation date stay in the current cycle
        // (TC-04 boundary: exact match = same cycle, not next cycle).
        const firstBillingMonth = new Date(txDate);
        if (currentDay > billGenerationDate) {
          // Transaction is after current billing cycle cutoff, first installment next month
          firstBillingMonth.setMonth(firstBillingMonth.getMonth() + 1);
        }
        // Set to billing generation date
        firstBillingMonth.setDate(billGenerationDate);

        // Create parent transaction (the original full amount transaction)
        const parentTransaction = await tx.transaction.create({
          data: {
            name: `${name} (${installments} installments)`,
            amount,
            date: txDate,
            category,
            notes,
            installments,
            creditCardId,
            installmentNumber: 0, // 0 indicates this is the parent
            type: txType,
          },
        });

        // Create installment transactions
        for (let i = 1; i <= installments; i++) {
          const installmentDate = new Date(firstBillingMonth);
          installmentDate.setMonth(installmentDate.getMonth() + (i - 1));

          await tx.transaction.create({
            data: {
              name: `${name} (${i}/${installments})`,
              amount: installmentAmount,
              date: installmentDate,
              category,
              notes,
              installments,
              parentTransactionId: parentTransaction.id,
              installmentNumber: i,
              creditCardId,
              type: txType,
            },
          });
        }

        // Update the credit card balance
        await tx.credit_card.update({
          where: { id: creditCardId },
          data: {
            availableBalance: newAvailableBalance,
          },
        });
      } else {
        // Single payment transaction (possibly recurring)
        await tx.transaction.create({
          data: {
            name,
            amount,
            date: transactionDate,
            category,
            notes,
            installments,
            creditCardId,
            type: txType,
            isRecurring: isRecurring ?? false,
            recurringFrequency: recurringFrequency ?? null,
            recurringEndDate: recurringEndDate
              ? new Date(recurringEndDate)
              : null,
            isRecurringActive: isRecurring ? true : undefined,
            nextRecurDate,
          },
        });
        await tx.credit_card.update({
          where: { id: creditCardId },
          data: {
            availableBalance: newAvailableBalance,
          },
        });
      }
    } else if (bankAccountId) {
      // Verify the bank account belongs to the user
      const bankAccount = await tx.bank_account.findFirst({
        where: {
          id: bankAccountId,
          userId: session.user.id,
        },
      });

      if (!bankAccount) {
        throw new Error("Bank account not found or unauthorized");
      }

      // For expenses (positive amounts), reduce balance
      // For income (negative amounts), increase balance
      const newBalance = bankAccount.currentBalance - amount;

      // Only check for sufficient funds if it's an expense (positive amount)
      if (amount > 0 && newBalance < 0) {
        throw new Error(
          `Insufficient funds. Available: ${bankAccount.currentBalance}, Requested: ${amount}`,
        );
      }

      // Create transaction and update bank account balance
      await tx.transaction.create({
        data: {
          name,
          amount,
          date: transactionDate,
          category,
          notes,
          installments,
          bankAccountId,
          type: txType,
          isRecurring: isRecurring ?? false,
          recurringFrequency: recurringFrequency ?? null,
          recurringEndDate: recurringEndDate
            ? new Date(recurringEndDate)
            : null,
          isRecurringActive: isRecurring ? true : undefined,
          nextRecurDate,
        },
      });
      await tx.bank_account.update({
        where: { id: bankAccountId },
        data: {
          currentBalance: newBalance,
        },
      });
    }
  });
  if (refused) return refused;

  revalidatePath("/");
}

export async function createTransfer(
  formData: FormData,
): Promise<ActionResult> {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session?.user?.id) {
    throw new Error("Unauthorized");
  }

  const parse = CreateTransferSchema.safeParse({
    name: formData.get("name"),
    amount: formData.get("amount"),
    date: formData.get("date"),
    fromAccountId: formData.get("fromAccountId"),
    toAccountId: formData.get("toAccountId"),
  });
  if (!parse.success) {
    return { error: parse.error.issues[0].message };
  }
  const { name, amount, date, fromAccountId, toAccountId } = parse.data;

  try {
    await createTransferService(session.user.id, {
      fromAccountId,
      toAccountId,
      amount,
      date,
      legNames: (from, to) => ({
        from: `Transfer to ${to}: ${name || "Transfer"}`,
        to: `Transfer from ${from}: ${name || "Transfer"}`,
      }),
    });
  } catch (error) {
    return toActionError(error);
  }

  revalidatePath("/");
}

export async function getTransactions(
  creditCardId?: string,
  bankAccountId?: string,
) {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session?.user?.id) {
    throw new Error("Unauthorized");
  }

  const transactions = await db.transaction.findMany({
    where: creditCardId
      ? {
          creditCardId,
          creditCard: {
            userId: session.user.id,
          },
          OR: [{ installmentNumber: null }, { installmentNumber: { gt: 0 } }],
        }
      : bankAccountId
        ? {
            bankAccountId,
            bankAccount: {
              userId: session.user.id,
            },
            OR: [{ installmentNumber: null }, { installmentNumber: { gt: 0 } }],
          }
        : {
            AND: [
              {
                OR: [
                  {
                    creditCard: {
                      userId: session.user.id,
                    },
                  },
                  {
                    bankAccount: {
                      userId: session.user.id,
                    },
                  },
                ],
              },
              {
                OR: [
                  { installmentNumber: null },
                  { installmentNumber: { gt: 0 } },
                ],
              },
            ],
          },
    include: {
      creditCard: {
        select: {
          name: true,
          currency: true,
        },
      },
      bankAccount: {
        select: {
          name: true,
          currency: true,
        },
      },
    },
    orderBy: {
      date: "desc",
    },
  });

  return transactions;
}

export async function deleteTransaction(transactionId: string): Promise<void> {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session?.user?.id) {
    throw new Error("Unauthorized");
  }

  try {
    await deleteTransactionService(session.user.id, transactionId);
  } catch (error) {
    // The callers show a thrown error as a toast
    throw new Error(toActionError(error).error);
  }

  revalidatePath("/");
}

export async function updateTransaction(
  transactionId: string,
  formData: FormData,
): Promise<ActionResult> {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session?.user?.id) {
    throw new Error("Unauthorized");
  }

  try {
    await updateTransactionService(session.user.id, transactionId, {
      name: formData.get("name"),
      amount: formData.get("amount"),
      date: formData.get("date"),
      category: formData.get("category"),
      notes: (formData.get("notes") as string) || null,
    });
  } catch (error) {
    return toActionError(error);
  }

  revalidatePath("/");
}

export async function toggleRecurringStatus(
  transactionId: string,
): Promise<{ error?: string }> {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session?.user?.id) {
    throw new Error("Unauthorized");
  }

  const transaction = await db.transaction.findFirst({
    where: {
      id: transactionId,
      isRecurring: true,
      OR: [
        { creditCard: { userId: session.user.id } },
        { bankAccount: { userId: session.user.id } },
      ],
    },
  });

  if (!transaction) {
    return { error: "Recurring transaction not found or unauthorized" };
  }

  await db.transaction.update({
    where: { id: transactionId },
    data: { isRecurringActive: !transaction.isRecurringActive },
  });

  revalidatePath("/");
  return {};
}

// ---------------------------------------------------------------------------
// Transaction name autocomplete suggestions
// ---------------------------------------------------------------------------

export type TransactionSuggestion = {
  name: string;
  category: string | null;
  creditCardId: string | null;
  creditCardName: string | null;
  bankAccountId: string | null;
  bankAccountName: string | null;
};

export async function getTransactionSuggestions(
  query: string,
): Promise<TransactionSuggestion[]> {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session?.user?.id) throw new Error("Unauthorized");

  const trimmed = query.trim();
  if (trimmed.length < 2) return [];

  const rows = await db.transaction.findMany({
    where: {
      name: { contains: trimmed, mode: "insensitive" },
      NOT: { category: "Transfer" },
      OR: [
        { creditCard: { userId: session.user.id } },
        { bankAccount: { userId: session.user.id } },
      ],
    },
    distinct: ["name", "category", "creditCardId", "bankAccountId"],
    select: {
      name: true,
      category: true,
      creditCardId: true,
      bankAccountId: true,
      creditCard: { select: { name: true } },
      bankAccount: { select: { name: true } },
    },
    orderBy: { date: "desc" },
    take: 10,
  });

  return rows.map((r) => ({
    name: r.name,
    category: r.category ?? null,
    creditCardId: r.creditCardId ?? null,
    creditCardName: r.creditCard?.name ?? null,
    bankAccountId: r.bankAccountId ?? null,
    bankAccountName: r.bankAccount?.name ?? null,
  }));
}
