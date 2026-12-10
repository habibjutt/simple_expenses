/**
 * lib/services/bank-accounts.ts
 *
 * Creating, editing and deleting a user's bank accounts. The server actions
 * (app/api/bank-account-action.ts) and the v1 routes (app/api/v1/bank-accounts)
 * both call these, so the two can't drift apart. Failures are thrown as the
 * ServiceErrors in ./errors.
 */

import { checkCanAddBankAccount, withUserPlanLock } from "@/lib/plan-guards";
import { BankAccountSchema } from "@/lib/validations/bank-account";
import { SUPPORTED_CURRENCIES } from "@simple-expenses/types";
import { getPreferredCurrency } from "@/lib/preferred-currency";
import { NotFoundError, PlanLimitError, ValidationError } from "./errors";

function asRecord(input: unknown): Record<string, unknown> {
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    throw new ValidationError("Invalid JSON body");
  }
  return input as Record<string, unknown>;
}

/** Checks an account's fields the way the web form is checked. */
function parseBankAccount(fields: Record<string, unknown>) {
  const parse = BankAccountSchema.safeParse(fields);
  if (!parse.success) throw new ValidationError(parse.error.issues[0].message);
  const data = parse.data;

  // The schema checks the length before it strips tags and trims, so a name of
  // only spaces or tags gets through as ""
  if (!data.name) throw new ValidationError("Name is required");
  if (!SUPPORTED_CURRENCIES.some((c) => c.code === data.currency)) {
    throw new ValidationError("Invalid currency code");
  }
  return data;
}

/** Adds an account for the user. Throws PlanLimitError at the plan's account limit. */
export async function createBankAccount(userId: string, input: unknown) {
  // Checked before the input, so a user at the limit is told so whatever they send
  const guard = await checkCanAddBankAccount(userId);
  if (!guard.allowed) throw new PlanLimitError(guard);

  const fields = asRecord(input);
  const data = parseBankAccount({
    ...fields,
    currency: fields.currency ?? (await getPreferredCurrency(userId)),
  });

  // Parallel requests all pass the check above before any of them inserts, so
  // check again, and insert, under the user's plan lock
  return withUserPlanLock(userId, async (lock) => {
    const lockedGuard = await checkCanAddBankAccount(userId, lock);
    if (!lockedGuard.allowed) throw new PlanLimitError(lockedGuard);

    return lock.tx.bank_account.create({
      // A new account holds what it started with
      data: { ...data, currentBalance: data.initialBalance, userId },
    });
  });
}

/**
 * Edits an account. Fields missing from `input` keep their value, so the v1
 * API can send only the ones that change.
 */
export async function updateBankAccount(
  userId: string,
  accountId: string,
  input: unknown,
) {
  // Under the user's lock because creating a transaction reads the account's
  // balance and writes it back, which would undo a change made in between
  return withUserPlanLock(userId, async ({ tx }) => {
    const account = await tx.bank_account.findFirst({
      where: { id: accountId, userId },
    });
    if (!account) throw new NotFoundError("Bank account not found");

    const data = parseBankAccount({
      name: account.name,
      initialBalance: account.initialBalance,
      currency: account.currency,
      ...asRecord(input),
    });

    // Its transactions are in the old currency and nothing converts them
    if (
      data.currency !== account.currency &&
      (await tx.transaction.count({ where: { bankAccountId: accountId } })) > 0
    ) {
      throw new ValidationError(
        "Currency can't be changed once the account has transactions",
      );
    }

    return tx.bank_account.update({
      where: { id: accountId },
      data: {
        ...data,
        // The balance moves by as much as the initial balance did
        currentBalance: {
          increment: data.initialBalance - account.initialBalance,
        },
      },
    });
  });
}

/** Deletes an account and, with it, its transactions (onDelete: Cascade). */
export async function deleteBankAccount(userId: string, accountId: string) {
  // Under the user's lock, so it can't race a transaction being written
  const count = await withUserPlanLock(userId, async ({ tx }) => {
    const result = await tx.bank_account.deleteMany({
      where: { id: accountId, userId },
    });
    return result.count;
  });
  if (count === 0) throw new NotFoundError("Bank account not found");
}
