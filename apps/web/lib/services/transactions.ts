/**
 * lib/services/transactions.ts
 *
 * Creating, editing and deleting transactions and moving money between
 * accounts. The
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

import type { ZodType } from "zod";
import type { Prisma } from "@/generated/prisma/client";
import { parseTransactionDate } from "@/lib/api-auth";
import { validateUserCategory } from "@/lib/category-validation";
import { checkCanAddTransaction, withUserPlanLock } from "@/lib/plan-guards";
import { sanitizeString } from "@/lib/sanitize";
import { CreateTransactionSchema } from "@/lib/validations/transaction";
import { NotFoundError, PlanLimitError, ValidationError } from "./errors";

/** The largest amount (in either direction) a transaction or transfer can have. */
export const MAX_AMOUNT = 1e12;

const MAX_NAME_LENGTH = 255;
const MAX_NOTES_LENGTH = 500;

/** Most installments a purchase can be split into. */
export const MAX_INSTALLMENTS = 60;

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
 * An amount: a number or a plain decimal string that is finite, not zero and at most
 * MAX_AMOUNT in either direction. The sign is kept (expense positive, income
 * negative).
 */
export function parseAmount(raw: unknown): number {
  let amount: number;
  if (typeof raw === "number") {
    amount = raw;
  } else if (typeof raw === "string" && /^-?(\d+\.?\d*|\.\d+)$/.test(raw)) {
    // Plain decimals only: not "0x10", "1e3", " 5 " or "Infinity"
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

// ─── Create ───────────────────────────────────────────────────────────────────

export type RecurringFrequency = "daily" | "weekly" | "monthly" | "yearly";

/** The day `day` of the month `month` (0-based, may overflow) as a UTC date, or its last day if the month is shorter. */
function utcDayOfMonth(year: number, month: number, day: number): Date {
  const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  return new Date(Date.UTC(year, month, Math.min(day, lastDay)));
}

/**
 * The date after `from` that a recurring transaction repeats on, in UTC. A
 * month or year that is too short for the day lands on its last day (31 Jan
 * repeats on 28/29 Feb, not on 3 Mar). `anchorDay` is the day of the month the
 * series started on (the template's own date); monthly and yearly dates are
 * computed from it so a short month doesn't pull later ones down (31 Jan, 28
 * Feb, 31 Mar, 30 Apr). It defaults to the day of `from`.
 */
export function computeNextRecurDate(
  from: Date,
  frequency: string,
  anchorDay?: number,
): Date {
  const y = from.getUTCFullYear();
  const m = from.getUTCMonth();
  const d = from.getUTCDate();
  const day = anchorDay ?? d;
  const time = from.getTime() - Date.UTC(y, m, d);
  switch (frequency) {
    case "daily":
      return new Date(Date.UTC(y, m, d + 1) + time);
    case "weekly":
      return new Date(Date.UTC(y, m, d + 7) + time);
    case "monthly":
      return new Date(utcDayOfMonth(y, m + 1, day).getTime() + time);
    case "yearly":
      return new Date(utcDayOfMonth(y + 1, m, day).getTime() + time);
    default:
      return new Date(from);
  }
}

/** Runs one of the CreateTransactionSchema fields, with the first problem as a ValidationError. */
function checked<T>(schema: ZodType<T>, value: unknown): T {
  const result = schema.safeParse(value);
  if (!result.success) {
    throw new ValidationError(result.error.issues[0].message);
  }
  return result.data;
}

/** "", null and undefined count as not given. */
const isBlank = (value: unknown) =>
  value === undefined || value === null || value === "";

/** An id field: text, or not given. */
function parseId(value: unknown, label: string): string | null {
  if (isBlank(value)) return null;
  if (typeof value !== "string") {
    throw new ValidationError(`${label} must be text`);
  }
  return value;
}

/**
 * A whole number of installments from 1 to MAX_INSTALLMENTS, as a number or a
 * numeric string (form data). Not given means 1.
 */
export function parseInstallments(raw: unknown): number {
  if (isBlank(raw)) return 1;
  const n =
    typeof raw === "number"
      ? raw
      : typeof raw === "string" && raw.trim() !== ""
        ? Number(raw)
        : NaN;
  if (!Number.isInteger(n) || n < 1 || n > MAX_INSTALLMENTS) {
    throw new ValidationError(
      `installments must be a whole number from 1 to ${MAX_INSTALLMENTS}`,
    );
  }
  return n;
}

export interface CreateTransactionInput {
  name: unknown;
  /** Expense positive, income (cashback, refunds) negative. */
  amount: unknown;
  date: unknown;
  category: unknown;
  notes?: unknown;
  creditCardId?: unknown;
  bankAccountId?: unknown;
  installments?: unknown;
  isRecurring?: unknown;
  recurringFrequency?: unknown;
  recurringEndDate?: unknown;
  /** Only "expense" and "income" are accepted, and the amount's sign decides anyway. */
  type?: unknown;
}

/**
 * Adds a transaction to one of the user's cards or accounts and moves its
 * balance. Returns the new row; for an installment plan, the parent row (the
 * original purchase), with the installments created under it.
 *
 * - The sign of the amount decides the type: expense positive, income
 *   negative, whatever `type` says.
 * - A card expense can't take the available balance below 0, cashback can't
 *   take it above the limit, and a bank expense can't take the balance below 0.
 * - Installments (credit cards only) are a whole number from 1 to
 *   MAX_INSTALLMENTS, one per bill from the first bill the purchase falls in:
 *   a purchase after the bill-generation day goes on the next month's bill,
 *   one on or before it stays on this month's.
 * - A recurring transaction repeats on its frequency until its end date (the
 *   cron route creates the repeats); it can't also be an installment plan.
 * - The plan limit, the balance check and the inserts run under the user's
 *   plan lock, so overlapping requests can't overspend or pass the limit.
 */
export async function createTransaction(userId: string, input: unknown) {
  // Cheap early refusal; checked again under the lock below
  const guard = await checkCanAddTransaction(userId);
  if (!guard.allowed) throw new PlanLimitError(guard);

  const body = asRecord(input);
  const shape = CreateTransactionSchema.shape;

  if (typeof body.name !== "string")
    throw new ValidationError("Name is required");
  const name = checked(shape.name, body.name);
  if (!name) throw new ValidationError("Name is required");

  const amount = parseAmount(body.amount);
  const date = parseDay(body.date);

  if (typeof body.category !== "string") {
    throw new ValidationError("Category is required");
  }
  const category = checked(shape.category, body.category);
  if (!category) throw new ValidationError("Category is required");
  assertNotTransferCategory(category);

  if (body.type === "transfer") {
    throw new ValidationError("Use a transfer to move money between accounts");
  }

  let notes: string | null = null;
  if (!isBlank(body.notes)) {
    if (typeof body.notes !== "string") {
      throw new ValidationError("Notes must be text");
    }
    notes = checked(shape.notes, body.notes) || null;
  }

  const creditCardId = parseId(body.creditCardId, "creditCardId");
  const bankAccountId = parseId(body.bankAccountId, "bankAccountId");
  if (!creditCardId && !bankAccountId) {
    throw new ValidationError(
      "Either a credit card or a bank account must be selected",
    );
  }
  if (creditCardId && bankAccountId) {
    throw new ValidationError(
      "Cannot use both a credit card and a bank account for the same transaction",
    );
  }

  const installments = parseInstallments(body.installments);
  if (installments > 1 && !creditCardId) {
    throw new ValidationError("Installments are only for credit cards");
  }

  let isRecurring = false;
  if (!isBlank(body.isRecurring)) {
    if (typeof body.isRecurring !== "boolean") {
      throw new ValidationError("isRecurring must be true or false");
    }
    isRecurring = body.isRecurring;
  }
  let recurringFrequency: RecurringFrequency | null = null;
  let recurringEndDate: Date | null = null;
  if (isRecurring) {
    if (isBlank(body.recurringFrequency)) {
      throw new ValidationError("Please select a recurring frequency");
    }
    recurringFrequency = checked(
      shape.recurringFrequency,
      body.recurringFrequency,
    ) as RecurringFrequency;
    if (installments > 1) {
      throw new ValidationError(
        "A recurring transaction can't be split into installments",
      );
    }
    if (!isBlank(body.recurringEndDate)) {
      if (typeof body.recurringEndDate !== "string") {
        throw new ValidationError("Invalid end date");
      }
      recurringEndDate = new Date(body.recurringEndDate);
      if (isNaN(recurringEndDate.getTime())) {
        throw new ValidationError("Invalid end date");
      }
      if (recurringEndDate < date) {
        throw new ValidationError("End date can't be before the start date");
      }
    }
  }

  // The sign of the amount decides the type, whatever the client sends
  const type = amount < 0 ? "income" : "expense";

  // validateUserCategory uses the shared connection pool, so it can't run
  // inside the lock (see withUserPlanLock)
  const categoryCheck = await validateUserCategory(userId, category, type);
  if (!categoryCheck.valid) throw new ValidationError(categoryCheck.error!);

  const nextRecurDate = recurringFrequency
    ? computeNextRecurDate(date, recurringFrequency)
    : null;
  const recurring = isRecurring
    ? {
        isRecurring: true,
        recurringFrequency,
        recurringEndDate,
        isRecurringActive: true,
        nextRecurDate,
      }
    : {};

  // Parallel requests all pass the checks above before any of them inserts,
  // and would all read the same balance, so everything from here on runs under
  // the user's plan lock: check again, read the account, write.
  return withUserPlanLock(userId, async (lock) => {
    const { tx } = lock;

    const lockedGuard = await checkCanAddTransaction(userId, lock);
    if (!lockedGuard.allowed) throw new PlanLimitError(lockedGuard);

    if (creditCardId) {
      const card = await tx.credit_card.findFirst({
        where: { id: creditCardId, userId },
      });
      if (!card) throw new NotFoundError("Credit card not found");
      assertCardCanChange(card, amount);

      let created;
      if (installments > 1) {
        created = await tx.transaction.create({
          data: {
            name: `${name} (${installments} installments)`,
            amount,
            date,
            category,
            notes,
            installments,
            creditCardId,
            installmentNumber: 0, // 0 marks the parent
            type,
          },
        });

        // A purchase after the bill-generation day goes on the next month's
        // bill; one on or before it stays on this month's
        const first = date.getUTCDate() > card.billGenerationDate ? 1 : 0;
        const perInstallment = amount / installments;
        for (let i = 1; i <= installments; i++) {
          await tx.transaction.create({
            data: {
              name: `${name} (${i}/${installments})`,
              amount: perInstallment,
              date: utcDayOfMonth(
                date.getUTCFullYear(),
                date.getUTCMonth() + first + (i - 1),
                card.billGenerationDate,
              ),
              category,
              notes,
              installments,
              parentTransactionId: created.id,
              installmentNumber: i,
              creditCardId,
              type,
            },
          });
        }
      } else {
        created = await tx.transaction.create({
          data: {
            name,
            amount,
            date,
            category,
            notes,
            installments,
            creditCardId,
            type,
            ...recurring,
          },
        });
      }

      await tx.credit_card.update({
        where: { id: card.id },
        data: { availableBalance: { decrement: amount } },
      });
      return created;
    }

    const account = await tx.bank_account.findFirst({
      where: { id: bankAccountId!, userId },
    });
    if (!account) throw new NotFoundError("Bank account not found");
    assertAccountCanChange(account, amount);

    const created = await tx.transaction.create({
      data: {
        name,
        amount,
        date,
        category,
        notes,
        installments,
        bankAccountId: account.id,
        type,
        ...recurring,
      },
    });
    await tx.bank_account.update({
      where: { id: account.id },
      data: { currentBalance: { decrement: amount } },
    });
    return created;
  });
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
  isRecurring?: boolean;
  recurringFrequency?: RecurringFrequency;
  /** null clears the end date. */
  recurringEndDate?: Date | null;
}

/** An end date for a recurring transaction: a date string, or blank for none. */
function parseRecurringEndDate(raw: unknown): Date | null {
  if (isBlank(raw)) return null;
  if (typeof raw !== "string") throw new ValidationError("Invalid end date");
  const parsed = new Date(raw);
  if (isNaN(parsed.getTime())) throw new ValidationError("Invalid end date");
  return parsed;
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

  // Recurring fields: not given means unchanged
  if (!isBlank(body.isRecurring)) {
    if (typeof body.isRecurring !== "boolean") {
      throw new ValidationError("isRecurring must be true or false");
    }
    fields.isRecurring = body.isRecurring;
  }
  if (!isBlank(body.recurringFrequency)) {
    fields.recurringFrequency = checked(
      CreateTransactionSchema.shape.recurringFrequency,
      body.recurringFrequency,
    ) as RecurringFrequency;
  }
  if (body.recurringEndDate !== undefined) {
    fields.recurringEndDate = parseRecurringEndDate(body.recurringEndDate);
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
 *
 * Recurring fields (isRecurring, recurringFrequency, recurringEndDate) follow
 * the rules of creating one: a frequency is required, the end date can't be
 * before the start date, and installments can't repeat. They can only be set
 * on the original ("parent") transaction. A repeat the cron generated is an
 * ordinary row (isRecurring false, parentRecurringId set): its name, amount,
 * date, category and notes can be edited, but asking to make it recurring or
 * to change its frequency or end date is refused; `isRecurring: false` on it
 * is ignored, as a form sends it with every save. A frequency or end date
 * without `isRecurring` on a plain original is refused. Turning recurring on
 * again after it was off continues the series: the next date is the first
 * scheduled one from today on after the latest repeat, so no date is made
 * twice and missed ones aren't back-filled. Turning recurring off
 * stops future repeats and keeps the ones already made. Changing the
 * frequency, or the date before any repeat exists, reschedules the next one.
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
    if (
      existing.type === "transfer" ||
      existing.category === "Transfer" ||
      existing.isBillPayment
    ) {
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

    // Recurring fields live on the original only
    const isInstance = !!existing.parentRecurringId;
    const isInstallmentRow =
      existing.installmentNumber !== null ||
      !!existing.parentTransactionId ||
      existing.installments > 1;
    let recurringData: Prisma.transactionUpdateInput = {};
    if (isInstance || isInstallmentRow) {
      const asksForRecurring =
        fields.isRecurring === true ||
        (fields.isRecurring === undefined &&
          (fields.recurringFrequency !== undefined ||
            !!fields.recurringEndDate));
      if (asksForRecurring) {
        throw new ValidationError(
          isInstance
            ? "This is a repeat made by a recurring transaction. Edit the original instead."
            : "A recurring transaction can't be split into installments",
        );
      }
    } else {
      const start = fields.date ?? existing.date;
      const wantRecurring = fields.isRecurring ?? existing.isRecurring;
      if (
        !existing.isRecurring &&
        fields.isRecurring === undefined &&
        (fields.recurringFrequency !== undefined || !!fields.recurringEndDate)
      ) {
        throw new ValidationError(
          "Turn on repeating (isRecurring) to set a frequency or end date.",
        );
      }
      if (wantRecurring) {
        const frequency =
          fields.recurringFrequency ?? existing.recurringFrequency;
        if (!frequency) {
          throw new ValidationError("Please select a recurring frequency");
        }
        const endDate =
          fields.recurringEndDate !== undefined
            ? fields.recurringEndDate
            : existing.recurringEndDate;
        if (endDate && endDate < start) {
          throw new ValidationError("End date can't be before the start date");
        }
        recurringData = {
          isRecurring: true,
          recurringFrequency: frequency,
          recurringEndDate: endDate,
        };
        if (!existing.isRecurring) {
          recurringData.isRecurringActive = true;
          // Turning repeating back on after it was off continues the series:
          // the next date follows the latest repeat (never one already made)
          // and, like resuming, skips dates missed while it was off
          const latest = await tx.transaction.findFirst({
            where: { parentRecurringId: existing.id },
            orderBy: { date: "desc" },
            select: { date: true },
          });
          if (latest) {
            recurringData.nextRecurDate = firstDateFromToday(
              latest.date,
              frequency,
              start.getUTCDate(),
            );
          } else {
            recurringData.nextRecurDate = computeNextRecurDate(
              start,
              frequency,
            );
          }
        } else if (
          frequency !== existing.recurringFrequency ||
          (fields.date !== undefined &&
            fields.date.getTime() !== existing.date.getTime())
        ) {
          // Count from the latest repeat, or from the start if there is none
          const latest = await tx.transaction.findFirst({
            where: { parentRecurringId: existing.id },
            orderBy: { date: "desc" },
            select: { date: true },
          });
          recurringData.nextRecurDate = computeNextRecurDate(
            latest?.date ?? start,
            frequency,
            start.getUTCDate(),
          );
        }
      } else if (existing.isRecurring) {
        recurringData = {
          isRecurring: false,
          recurringFrequency: null,
          recurringEndDate: null,
          isRecurringActive: false,
          nextRecurDate: null,
        };
      }
    }

    return tx.transaction.update({
      where: { id: existing.id },
      data: {
        ...recurringData,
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

/**
 * The first scheduled date on or after today (UTC). `from` is the latest
 * repeat made (the date after it is the first candidate), or with
 * `fromIsNext` the date already scheduled next.
 */
function firstDateFromToday(
  from: Date,
  frequency: string,
  anchorDay: number,
  fromIsNext = false,
): Date {
  const now = new Date();
  const today = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()),
  );
  let next = fromIsNext
    ? from
    : computeNextRecurDate(from, frequency, anchorDay);
  for (let i = 0; next < today && i < 5000; i++) {
    next = computeNextRecurDate(next, frequency, anchorDay);
  }
  return next;
}

// ─── Pause / resume ───────────────────────────────────────────────────────────

/**
 * Pauses or resumes a recurring transaction (the original, not one of its
 * repeats). `active` omitted flips the current state. Resuming skips the
 * repeats missed while paused (the next one is the first scheduled date from
 * today on, keeping the original day of the month) and is refused once the end
 * date has passed, or when no scheduled date is left before it. Returns the updated row.
 */
export async function setRecurringActive(
  userId: string,
  transactionId: string,
  active?: boolean,
) {
  if (active !== undefined && typeof active !== "boolean") {
    throw new ValidationError("active must be true or false");
  }
  return withUserPlanLock(userId, async ({ tx }) => {
    const existing = await tx.transaction.findFirst({
      where: {
        id: transactionId,
        isRecurring: true,
        OR: [{ creditCard: { userId } }, { bankAccount: { userId } }],
      },
    });
    if (!existing) throw new NotFoundError("Recurring transaction not found");

    const next = active ?? !existing.isRecurringActive;
    if (next === existing.isRecurringActive) return existing;
    if (!next) {
      return tx.transaction.update({
        where: { id: existing.id },
        data: { isRecurringActive: false },
      });
    }

    const now = new Date();
    const today = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()),
    );
    if (existing.recurringEndDate && existing.recurringEndDate < today) {
      throw new ValidationError(
        "The end date has passed. Change the end date to resume.",
      );
    }
    const frequency = existing.recurringFrequency;
    if (!frequency)
      throw new ValidationError("Please select a recurring frequency");
    const nextDate = firstDateFromToday(
      existing.nextRecurDate ?? computeNextRecurDate(existing.date, frequency),
      frequency,
      existing.date.getUTCDate(),
      true,
    );
    if (existing.recurringEndDate && nextDate > existing.recurringEndDate) {
      throw new ValidationError(
        "No repeat is left before the end date. Move the end date to resume.",
      );
    }
    return tx.transaction.update({
      where: { id: existing.id },
      data: { isRecurringActive: true, nextRecurDate: nextDate },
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

    // The account-side record of a credit card bill payment. Deleting it alone
    // would leave the bill marked paid, so it goes with the payment instead.
    if (existing.paidInvoiceId) {
      throw new ValidationError(
        "This is a credit card bill payment. To remove it, undo the payment on the bill.",
      );
    }
    if (existing.isBillPayment) {
      throw new ValidationError(
        "This is a payment for a credit card that has been deleted. It stays in the account history.",
      );
    }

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
 * The leg names web and mobile give a transfer: "Transfer to <account>:
 * <description>" on the source and "Transfer from <account>: <description>"
 * on the destination ("Transfer" when there is no description).
 */
export function transferLegNames(
  description?: string | null,
): TransferInput["legNames"] {
  const label = description || "Transfer";
  return (from, to) => ({
    from: `Transfer to ${to}: ${label}`,
    to: `Transfer from ${from}: ${label}`,
  });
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
