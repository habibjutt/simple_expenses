"use server";

import { db } from "@/lib/db";
import { revalidatePath } from "next/cache";
import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { CreateTransferSchema } from "@/lib/validations/transaction";
import type { ActionResult } from "@/lib/validations";
import { toActionError } from "@/lib/services/errors";
import {
  createTransaction as createTransactionService,
  createTransfer as createTransferService,
  deleteTransaction as deleteTransactionService,
  transferLegNames,
  updateTransaction as updateTransactionService,
} from "@/lib/services/transactions";

export async function createTransaction(
  formData: FormData,
): Promise<ActionResult> {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session?.user?.id) {
    throw new Error("Unauthorized");
  }

  try {
    await createTransactionService(session.user.id, {
      name: formData.get("name"),
      amount: formData.get("amount"),
      date: formData.get("date"),
      category: formData.get("category"),
      notes: formData.get("notes"),
      creditCardId: formData.get("creditCardId"),
      bankAccountId: formData.get("bankAccountId"),
      installments: formData.get("installments"),
      isRecurring: formData.get("isRecurring") === "true",
      recurringFrequency: formData.get("recurringFrequency"),
      recurringEndDate: formData.get("recurringEndDate"),
    });
  } catch (error) {
    return toActionError(error);
  }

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
      legNames: transferLegNames(name),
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
