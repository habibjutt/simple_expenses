/**
 * lib/services/transactions.ts
 *
 * Editing and deleting transactions and moving money between accounts. The
 * server actions (app/api/transaction-action.ts) and the v1 routes
 * (app/api/v1/transactions) both call these, so web and mobile follow the same
 * rules. Failures are thrown as the ServiceErrors in ./errors.
 *
 * Everything that changes a balance runs under the user's plan lock
 * (withUserPlanLock), the same lock creating a transaction takes. The
 * transaction and the account are read inside it, so a balance change is
 * always computed from the row as it is now, and two changes to one account
 * can't overwrite each other.
 */

import { parseTransactionDate } from "@/lib/api-auth";
import { validateUserCategory } from "@/lib/category-validation";
import { withUserPlanLock } from "@/lib/plan-guards";
import { sanitizeString } from "@/lib/sanitize";
import { NotFoundError, ValidationError } from "./errors";

/** The largest amount (in either direction) a transaction or transfer can have. */
export const MAX_AMOUNT = 1e12;

const MAX_NAME_LENGTH = 255;
const MAX_NOTES_LENGTH = 500;

/** Float noise smaller than this doesn't count as crossing a limit. */
const EPSILON = 1e-9;

/** Transfers have their own route; this category belongs to them. */
export const TRANSFER_CATEGORY = "Transfer";

// ─── Validation helpers ───────────────────────────────────────────────────────

/** `input` as an object, or a ValidationError for null, arrays and scalars. */
export function asRecord(input: unknown): Record<string, unknown> {
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    throw new ValidationError("Invalid JSON body");
  }
  return input as Record<string, unknown>;
}

/**
 * An amount: a number or a numeric string that is finite, not zero and at most
 * MAX_AMOUNT in either direction. The sign is kept (expense positive, income
 * negative).
 */
export function parseAmount(raw: unknown): number {
  let amount: number;
  if (typeof raw === "number") {
    amount = raw;
  } else if (typeof raw === "string" && raw.trim() !== "") {
    amount = Number(raw);
  } else {
    throw new ValidationError("amount must be a number");
  }
  if (!Number.isFinite(amount)) {
    throw new ValidationError("amount must be a finite number");
  }
  if (amount === 0) throw new ValidationError("amount cannot be zero");
  if (Math.abs(amount) > MAX_AMOUNT) {
    throw new ValidationError(`amount cannot be more than ${MAX_AMOUNT}`);
  }
  return amount;
}

/**
 * A transaction date: a string for a day that exists (2026-02-30 is refused
 * rather than rolled over to March 2) and isn't too far in the future.
 */
export function parseDay(raw: unknown): Date {
  if (typeof raw !== "string" || raw.trim() === "") {
    throw new ValidationError("Invalid date format");
  }
  const ymd = /^(\d{4})-(\d{2})-(\d{2})(?!\d)/.exec(raw.trim());
  if (ymd) {
    const [year, month, day] = [Number(ymd[1]), Number(ymd[2]), Number(ymd[3])];
    const check = new Date(Date.UTC(year, month - 1, day));
    if (
      check.getUTCFullYear() !== year ||
      check.getUTCMonth() !== month - 1 ||
      check.getUTCDate() !== day
    ) {
      throw new ValidationError("Invalid date format");
    }
  }
  const parsed = parseTransactionDate(raw);
  if (typeof parsed === "string") throw new ValidationError(parsed);
  return parsed;
}

/** Refuses the category that only transfers use. */
export function assertNotTransferCategory(category: string) {
  if (category === TRANSFER_CATEGORY) {
    throw new ValidationError(
      'The "Transfer" category is only for transfers between your accounts. Use a transfer instead, or pick another category.',
    );
  }
}

/**
 * Refuses a change to a card that would take its available balance below 0
 * (an expense) or above its limit (cashback). `delta` is how much more is
 * spent on the card: the amount of a new transaction, or the new amount minus
 * the old one on an edit.
 */
export function assertCardCanChange(
  card: { availableBalance: number; cardLimit: number },
  delta: number,
) {
  const next = card.availableBalance - delta;
  if (delta > 0 && next < -EPSILON) {
    throw new ValidationError(
      `Insufficient credit limit. Available: ${card.availableBalance}, Requested: ${delta}`,
    );
  }
  if (delta < 0 && next > card.cardLimit + EPSILON) {
    throw new ValidationError(
      `Cashback would exceed card limit. Current available: ${card.availableBalance}, Card limit: ${card.cardLimit}`,
    );
  }
}

/** Refuses a change that would take a bank account's balance below 0. */
export function assertAccountCanChange(
  account: { currentBalance: number },
  delta: number,
) {
  if (delta > 0 && account.currentBalance - delta < -EPSILON) {
    throw new ValidationError(
      `Insufficient funds. Available: ${account.currentBalance}, Requested: ${delta}`,
    );
  }
}

// ─── Update ───────────────────────────────────────────────────────────────────

interface UpdateFields {
  name?: string;
  amount?: number;
  date?: Date;
  category?: string;
  /** null clears the notes. */
  notes?: string | null;
  type?: "expense" | "income";
}

/** Checks the fields of an edit; fields the input leaves out stay undefined. */
function parseUpdateFields(input: unknown): UpdateFields {
  const body = asRecord(input);
  const fields: UpdateFields = {};

  if (body.name !== undefined) {
    if (typeof body.name !== "string") {
      throw new ValidationError("Name is required");
    }
    if (body.name.length > MAX_NAME_LENGTH) {
      throw new ValidationError("Name is too long");
    }
    // The tags are stripped after the length check, so a name of only tags
    // or spaces is empty by now
    fields.name = sanitizeString(body.name);
    if (!fields.name) throw new ValidationError("Name is required");
  }

  if (body.amount !== undefined) fields.amount = parseAmount(body.amount);

  if (body.date !== undefined) fields.date = parseDay(body.date);

  if (body.category !== undefined) {
    if (typeof body.category !== "string") {
      throw new ValidationError("Category is required");
    }
    fields.category = sanitizeString(body.category);
    if (!fields.category) throw new ValidationError("Category is required");
    assertNotTransferCategory(fields.category);
  }

  // null and "" clear the notes
  if (body.notes !== undefined) {
    if (body.notes === null) {
      fields.notes = null;
    } else if (typeof body.notes === "string") {
      if (body.notes.length > MAX_NOTES_LENGTH) {
        throw new ValidationError("Notes are too long");
      }
      fields.notes = sanitizeString(body.notes) || null;
    } else {
      throw new ValidationError("Notes must be text");
    }
  }

  if (body.type !== undefined) {
    if (body.type !== "expense" && body.type !== "income") {
      throw new ValidationError("type must be expense or income");
    }
    fields.type = body.type;
  }

  return fields;
}

/**
 * Edits a transaction and moves its account's balance by the difference in
 * the amount. Fields missing from `input` keep their value, so the v1 API can
 * send only the ones that change. Returns the updated row.
 *
 * Not editable: an installment plan's parent, a transfer, and the amount of
 * any row of an installment plan (deleting the plan would refund only the
 * parent, so a changed installment would leak credit).
 */
export async function updateTransaction(
  userId: string,
  transactionId: string,
  input: unknown,
) {
  const fields = parseUpdateFields(input);

  // validateUserCategory uses the shared connection pool, so it can't run
  // inside the lock (see withUserPlanLock)
  if (fields.category !== undefined) {
    const check = await validateUserCategory(userId, fields.category);
    if (!check.valid) throw new ValidationError(check.error!);
  }

  return withUserPlanLock(userId, async ({ tx }) => {
    const existing = await tx.transaction.findFirst({
      where: {
        id: transactionId,
        OR: [{ creditCard: { userId } }, { bankAccount: { userId } }],
      },
    });
    if (!existing) throw new NotFoundError("Transaction not found");

    if (existing.installmentNumber === 0) {
      throw new ValidationError(
        "Cannot directly edit an installment parent transaction",
      );
    }

    // A transfer can't be edited: changing one leg would leave the two
    // accounts out of step. Both legs have category "Transfer"; the ones made
    // by the transfer routes also have type "transfer".
    if (existing.type === "transfer" || existing.category === "Transfer") {
      throw new ValidationError("Transfers cannot be edited");
    }

    // Saving a form with the amount it already has isn't a change
    let newAmount = existing.amount;
    if (
      fields.amount !== undefined &&
      Math.abs(fields.amount - existing.amount) > EPSILON
    ) {
      if (
        existing.parentTransactionId ||
        (existing.installmentNumber ?? 0) > 0
      ) {
        throw new ValidationError(
          "The amount of an installment can't be changed. Delete the plan and add it again instead.",
        );
      }
      newAmount = fields.amount;
    }
    const delta = newAmount - existing.amount;

    // The sign of the amount is what moves the balance (expense positive,
    // income negative), so a type that disagrees with it is refused. Whenever
    // the type or the amount is sent, the stored type follows the sign.
    const isIncome = newAmount < 0;
    if (fields.type === "income" && !isIncome) {
      throw new ValidationError("An income amount must be negative");
    }
    if (fields.type === "expense" && isIncome) {
      throw new ValidationError("An expense amount must be positive");
    }

    if (delta !== 0) {
      if (existing.creditCardId) {
        const card = await tx.credit_card.findFirst({
          where: { id: existing.creditCardId, userId },
        });
        if (!card) throw new NotFoundError("Credit card not found");
        assertCardCanChange(card, delta);
        await tx.credit_card.update({
          where: { id: card.id },
          data: { availableBalance: { decrement: delta } },
        });
      } else if (existing.bankAccountId) {
        const account = await tx.bank_account.findFirst({
          where: { id: existing.bankAccountId, userId },
        });
        if (!account) throw new NotFoundError("Bank account not found");
        assertAccountCanChange(account, delta);
        await tx.bank_account.update({
          where: { id: account.id },
          data: { currentBalance: { decrement: delta } },
        });
      }
    }

    return tx.transaction.update({
      where: { id: existing.id },
      data: {
        name: fields.name,
        date: fields.date,
        category: fields.category,
        notes: fields.notes,
        amount: delta !== 0 ? newAmount : undefined,
        type:
          fields.type !== undefined || fields.amount !== undefined
            ? isIncome
              ? "income"
              : "expense"
            : undefined,
      },
    });
  });
}

// ─── Delete ───────────────────────────────────────────────────────────────────

/**
 * Deletes a transaction and gives its amount back to the card or account.
 * Deleting any row of an installment plan deletes the whole plan and refunds
 * the parent's full amount, once.
 */
export async function deleteTransaction(
  userId: string,
  transactionId: string,
): Promise<void> {
  await withUserPlanLock(userId, async ({ tx }) => {
    const owned = {
      OR: [{ creditCard: { userId } }, { bankAccount: { userId } }],
    };

    const existing = await tx.transaction.findFirst({
      where: { id: transactionId, ...owned },
    });
    if (!existing) throw new NotFoundError("Transaction not found");

    // A transaction that isn't part of a plan is its own parent
    const parent = existing.parentTransactionId
      ? await tx.transaction.findFirst({
          where: { id: existing.parentTransactionId, ...owned },
        })
      : existing;
    if (!parent) throw new NotFoundError("Transaction not found");

    await tx.transaction.deleteMany({
      where: { OR: [{ id: parent.id }, { parentTransactionId: parent.id }] },
    });

    if (parent.creditCardId) {
      await tx.credit_card.update({
        where: { id: parent.creditCardId },
        data: { availableBalance: { increment: parent.amount } },
      });
    } else if (parent.bankAccountId) {
      await tx.bank_account.update({
        where: { id: parent.bankAccountId },
        data: { currentBalance: { increment: parent.amount } },
      });
    }
  });
}

// ─── Transfer ─────────────────────────────────────────────────────────────────

export interface TransferInput {
  fromAccountId: unknown;
  toAccountId: unknown;
  amount: unknown;
  date: unknown;
  /** Stored on both legs; the caller has sanitized it. */
  notes?: string | null;
  /** Names of the two legs, given the names of the accounts. */
  legNames: (
    fromAccountName: string,
    toAccountName: string,
  ) => { from: string; to: string };
}

/**
 * Moves money from one of the user's bank accounts to another as two linked
 * transactions (category and type "Transfer"/"transfer"). Returns the amount.
 */
export async function createTransfer(
  userId: string,
  input: TransferInput,
): Promise<{ amount: number }> {
  if (
    typeof input.fromAccountId !== "string" ||
    typeof input.toAccountId !== "string" ||
    !input.fromAccountId ||
    !input.toAccountId
  ) {
    throw new ValidationError(
      "Both the source and the destination account are required",
    );
  }
  const { fromAccountId, toAccountId } = input;
  if (fromAccountId === toAccountId) {
    throw new ValidationError(
      "Source and destination accounts must be different",
    );
  }

  const amount = parseAmount(input.amount);
  if (amount < 0) {
    throw new ValidationError("Transfer amount must be greater than 0");
  }
  const date = parseDay(input.date);

  await withUserPlanLock(userId, async ({ tx }) => {
    const from = await tx.bank_account.findFirst({
      where: { id: fromAccountId, userId },
    });
    if (!from) throw new NotFoundError("Source bank account not found");
    const to = await tx.bank_account.findFirst({
      where: { id: toAccountId, userId },
    });
    if (!to) throw new NotFoundError("Destination bank account not found");

    if (from.currentBalance - amount < -EPSILON) {
      throw new ValidationError(
        `Insufficient funds. Available: ${from.currentBalance}, Requested: ${amount}`,
      );
    }

    const names = input.legNames(from.name, to.name);
    await tx.transaction.create({
      data: {
        name: names.from,
        amount,
        date,
        category: TRANSFER_CATEGORY,
        type: "transfer",
        notes: input.notes ?? null,
        installments: 1,
        bankAccountId: from.id,
      },
    });
    await tx.transaction.create({
      data: {
        name: names.to,
        amount: -amount,
        date,
        category: TRANSFER_CATEGORY,
        type: "transfer",
        notes: input.notes ?? null,
        installments: 1,
        bankAccountId: to.id,
      },
    });
    await tx.bank_account.update({
      where: { id: from.id },
      data: { currentBalance: { decrement: amount } },
    });
    await tx.bank_account.update({
      where: { id: to.id },
      data: { currentBalance: { increment: amount } },
    });
  });

  return { amount };
}
