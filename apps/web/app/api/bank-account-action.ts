"use server";

import { db } from "@/lib/db";
import { revalidatePath } from "next/cache";
import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import type { ActionResult } from "@/lib/validations";
import { IdSchema } from "@/lib/validations/invoice";
import * as bankAccountService from "@/lib/services/bank-accounts";
import { toActionError } from "@/lib/services/errors";

export async function createBankAccount(
  formData: FormData,
): Promise<ActionResult> {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session?.user?.id) {
    throw new Error("Unauthorized");
  }

  try {
    await bankAccountService.createBankAccount(session.user.id, {
      name: formData.get("name"),
      initialBalance: formData.get("initialBalance"),
      currency: formData.get("currency"),
    });
  } catch (error) {
    return toActionError(error);
  }

  revalidatePath("/");
}

export async function updateBankAccount(
  accountId: string,
  formData: FormData,
): Promise<ActionResult> {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session?.user?.id) {
    throw new Error("Unauthorized");
  }

  try {
    await bankAccountService.updateBankAccount(session.user.id, accountId, {
      name: formData.get("name"),
      initialBalance: formData.get("initialBalance"),
      currency: formData.get("currency"),
    });
  } catch (error) {
    return toActionError(error);
  }

  revalidatePath("/");
}

export async function getBankAccounts() {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session?.user?.id) {
    throw new Error("Unauthorized");
  }

  const accounts = await db.bank_account.findMany({
    where: {
      userId: session.user.id,
    },
    orderBy: {
      createdAt: "desc",
    },
  });

  return accounts;
}

export async function deleteBankAccount(accountId: string) {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session?.user?.id) {
    throw new Error("Unauthorized");
  }

  await bankAccountService.deleteBankAccount(session.user.id, accountId);

  revalidatePath("/");
}

export async function getBankAccountTransactions(
  accountId: string,
  month?: number,
  year?: number,
) {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session?.user?.id) {
    throw new Error("Unauthorized");
  }

  // Arguments of a server action are untrusted: only a plain string is an id
  const id = IdSchema.safeParse(accountId);
  if (!id.success) {
    throw new Error("Bank account not found or unauthorized");
  }

  // Get the bank account and verify ownership
  const account = await db.bank_account.findFirst({
    where: { id: id.data, userId: session.user.id },
  });

  if (!account) {
    throw new Error("Bank account not found or unauthorized");
  }

  // Determine the date range
  const now = new Date();
  const targetMonth = month !== undefined ? month : now.getMonth();
  const targetYear = year !== undefined ? year : now.getFullYear();

  const startDate = new Date(targetYear, targetMonth, 1);
  const endDate = new Date(targetYear, targetMonth + 1, 0, 23, 59, 59, 999);

  // Get transactions for the month
  const transactions = await db.transaction.findMany({
    where: {
      bankAccountId: account.id,
      date: {
        gte: startDate,
        lte: endDate,
      },
    },
    orderBy: {
      date: "desc",
    },
  });

  const totalAmount = transactions.reduce((sum, txn) => sum + txn.amount, 0);

  return {
    account: {
      id: account.id,
      name: account.name,
      initialBalance: account.initialBalance,
      currentBalance: account.currentBalance,
      currency: account.currency,
    },
    monthStartDate: startDate,
    monthEndDate: endDate,
    transactions,
    totalAmount,
  };
}
