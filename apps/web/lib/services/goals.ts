/**
 * lib/services/goals.ts
 *
 * A user's savings goals. The server actions (app/api/savings-goal-action.ts)
 * and the v1 routes (app/api/v1/goals) both call these. Failures are thrown as
 * the ServiceErrors in ./errors.
 *
 * `isCompleted` is never taken from the client: it is always
 * currentAmount >= targetAmount, set by whatever changed either number, so web
 * and mobile read the same stored flag.
 */

import { z } from "zod";
import { db } from "@/lib/db";
import {
  CreateSavingsGoalSchema,
  UpdateSavingsGoalSchema,
  ContributionSchema,
} from "@/lib/validations/savings-goal";
import { MAX_AMOUNT, plainNumber } from "@/lib/validations/credit-card";
import { NotFoundError, ValidationError } from "./errors";

const positiveAmount = (label: string) =>
  plainNumber(label).pipe(
    z
      .number()
      .positive(`${label} must be greater than 0`)
      .max(MAX_AMOUNT, `${label} is too large`),
  );

const color = z
  .string()
  .min(1, "Color is required")
  .max(32, "Color is too long");

const Create = CreateSavingsGoalSchema.extend({
  targetAmount: positiveAmount("Target amount"),
  color,
});

const Update = UpdateSavingsGoalSchema.omit({ isCompleted: true }).extend({
  targetAmount: positiveAmount("Target amount").optional(),
  currentAmount: plainNumber("Current amount")
    .pipe(
      z
        .number()
        .min(0, "Amount cannot be negative")
        .max(MAX_AMOUNT, "Amount is too large"),
    )
    .optional(),
  color: color.optional(),
});

const Contribution = ContributionSchema.extend({
  amount: positiveAmount("Contribution amount"),
});

function asRecord(input: unknown): Record<string, unknown> {
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    throw new ValidationError("Invalid JSON body");
  }
  return input as Record<string, unknown>;
}

/**
 * A deadline string: "YYYY-MM-DD", optionally followed by a time. The day must
 * exist ("2026-02-30" is refused, not rolled over to March 2 the way
 * `new Date` would); anything not in that shape is an Invalid Date.
 */
function parseDeadline(raw: string): Date {
  const ymd = /^(\d{4})-(\d{2})-(\d{2})(?:[T ].*)?$/.exec(raw.trim());
  if (!ymd) return new Date(Number.NaN);
  const [year, month, day] = [Number(ymd[1]), Number(ymd[2]), Number(ymd[3])];
  const check = new Date(Date.UTC(year, month - 1, day));
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    return new Date(Number.NaN);
  }
  return new Date(raw.trim());
}

/**
 * The deadline from a Date (the web form) or a "YYYY-MM-DD" / ISO string (v1);
 * null or "" clears it. Anything else is an error. A date-only string is
 * UTC midnight, like the other calendar days the app stores.
 */
function withDeadline(fields: Record<string, unknown>) {
  const { deadline } = fields;
  if (deadline === undefined) return fields;
  if (deadline === null || deadline === "")
    return { ...fields, deadline: null };
  const date =
    deadline instanceof Date
      ? deadline
      : typeof deadline === "string"
        ? parseDeadline(deadline)
        : new Date(Number.NaN);
  const year = date.getUTCFullYear();
  if (isNaN(date.getTime()) || year < 2000 || year > 2200) {
    throw new ValidationError("Invalid deadline");
  }
  return { ...fields, deadline: date };
}

function fail(error: z.ZodError): never {
  throw new ValidationError(error.issues[0].message);
}

export async function listGoals(userId: string) {
  return db.savings_goal.findMany({
    where: { userId },
    orderBy: { createdAt: "asc" },
  });
}

export async function getGoal(userId: string, id: string) {
  const goal = await db.savings_goal.findFirst({ where: { id, userId } });
  if (!goal) throw new NotFoundError("Savings goal not found");
  return goal;
}

export async function createGoal(userId: string, input: unknown) {
  const parse = Create.safeParse(withDeadline(asRecord(input)));
  if (!parse.success) fail(parse.error);
  const { name, targetAmount, color, deadline } = parse.data;
  // The schema checks the length before it strips tags and trims
  if (!name) throw new ValidationError("Name is required");

  return db.savings_goal.create({
    data: { userId, name, targetAmount, color, deadline: deadline ?? null },
  });
}

/**
 * Edits a goal. Fields missing from `input` keep their value; `isCompleted` in
 * the input is ignored, because it follows from the two amounts.
 */
export async function updateGoal(userId: string, id: string, input: unknown) {
  const parse = Update.safeParse(withDeadline(asRecord(input)));
  if (!parse.success) fail(parse.error);
  const data = parse.data;
  if (data.name !== undefined && !data.name) {
    throw new ValidationError("Name is required");
  }

  return db.$transaction(async (tx) => {
    // The first write locks the row, so the completion check below sees the
    // amounts this call left, even with a contribution in flight
    const { count } = await tx.savings_goal.updateMany({
      where: { id, userId },
      data,
    });
    if (count === 0) throw new NotFoundError("Savings goal not found");
    return settleCompletion(tx, id);
  });
}

/** Adds to a goal's saved amount, atomically, so parallel contributions all count. */
export async function contributeToGoal(
  userId: string,
  id: string,
  input: unknown,
) {
  const parse = Contribution.safeParse(asRecord(input));
  if (!parse.success) fail(parse.error);

  return db.$transaction(async (tx) => {
    const { count } = await tx.savings_goal.updateMany({
      where: { id, userId },
      data: { currentAmount: { increment: parse.data.amount } },
    });
    if (count === 0) throw new NotFoundError("Savings goal not found");
    return settleCompletion(tx, id);
  });
}

type Tx = Parameters<Parameters<typeof db.$transaction>[0]>[0];

/** Sets isCompleted from the row's own amounts; call after writing to the row in the same transaction. */
async function settleCompletion(tx: Tx, id: string) {
  const goal = await tx.savings_goal.findUniqueOrThrow({ where: { id } });
  const isCompleted = goal.currentAmount >= goal.targetAmount;
  if (isCompleted === goal.isCompleted) return goal;
  return tx.savings_goal.update({ where: { id }, data: { isCompleted } });
}

export async function deleteGoal(userId: string, id: string) {
  const { count } = await db.savings_goal.deleteMany({ where: { id, userId } });
  if (count === 0) throw new NotFoundError("Savings goal not found");
}
