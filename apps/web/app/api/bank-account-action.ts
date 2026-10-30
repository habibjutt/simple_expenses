"use server";

import { db } from "@/lib/db";
import { revalidatePath } from "next/cache";
import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { BankAccountSchema } from "@/lib/validations/bank-account";
import type { ActionResult } from "@/lib/validations";
import { checkCanAddBankAccount, withUserPlanLock } from "@/lib/plan-guards";

export async function createBankAccount(
  formData: FormData,
): Promise<ActionResult> {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session?.user?.id) {
    throw new Error("Unauthorized");
  }

  // Plan limit check
  const guard = await checkCanAddBankAccount(session.user.id);
  if (!guard.allowed) {
    return {
      error: guard.reason ?? "Plan limit reached.",
      planLimitReached: true,
      requiredPlan: guard.requiredPlan,
    };
  }

  const parse = BankAccountSchema.safeParse({
    name: formData.get("name"),
    initialBalance: formData.get("initialBalance"),
    currency: formData.get("currency"),
  });
  if (!parse.success) {
    return { error: parse.error.issues[0].message };
  }
  const { name, initialBalance, currency } = parse.data;

  // Parallel requests all pass the check above before any of them inserts, so
  // check again, and insert, under the user's plan lock
  const refused = await withUserPlanLock(session.user.id, async (lock) => {
    const lockedGuard = await checkCanAddBankAccount(session.user.id, lock);
    if (!lockedGuard.allowed) {
      return {
        error: lockedGuard.reason ?? "Plan limit reached.",
        planLimitReached: true,
        requiredPlan: lockedGuard.requiredPlan,
      };
    }

    await lock.tx.bank_account.create({
      data: {
        name,
        initialBalance,
        currentBalance: initialBalance,
        currency,
        userId: session.user.id,
      },
    });
  });
  if (refused) return refused;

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

  const account = await db.bank_account.findFirst({
    where: { id: accountId, userId: session.user.id },
  });

  if (!account) {
    throw new Error("Bank account not found or unauthorized");
  }

  const parse = BankAccountSchema.safeParse({
    name: formData.get("name"),
    initialBalance: formData.get("initialBalance"),
    currency: formData.get("currency"),
  });
  if (!parse.success) {
    return { error: parse.error.issues[0].message };
  }
  const { name, initialBalance, currency } = parse.data;

  // Calculate the difference in initial balance to adjust current balance
  const balanceDifference = initialBalance - account.initialBalance;
  const newCurrentBalance = account.currentBalance + balanceDifference;

  await db.bank_account.update({
    where: { id: accountId },
    data: {
      name,
      initialBalance,
      currentBalance: newCurrentBalance,
      currency,
    },
  });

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

  const account = await db.bank_account.findFirst({
    where: { id: accountId, userId: session.user.id },
  });

  if (!account) {
    throw new Error("Bank account not found or unauthorized");
  }

  await db.bank_account.delete({
    where: { id: accountId },
  });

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

  // Get the bank account and verify ownership
  const account = await db.bank_account.findFirst({
    where: { id: accountId, userId: session.user.id },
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
      bankAccountId: accountId,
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
