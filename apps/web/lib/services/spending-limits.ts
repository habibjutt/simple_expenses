/**
 * lib/services/spending-limits.ts
 *
 * A user's monthly spending limits, one per (category, month, year). The server
 * actions (app/api/spending-limit-action.ts) and the v1 routes
 * (app/api/v1/spending-limits) both call these. Failures are thrown as the
 * ServiceErrors in ./errors.
 */

import { z } from "zod";
import { db } from "@/lib/db";
import { SpendingLimitSchema } from "@/lib/validations/spending-limit";
import { MAX_AMOUNT, plainNumber } from "@/lib/validations/credit-card";
import { NotFoundError, ValidationError } from "./errors";
import { TRANSFER_CATEGORY, cleanCategoryName } from "./category-crud";

const monthField = plainNumber("Month").pipe(
  z
    .number()
    .int("Month must be between 1 and 12")
    .min(1, "Month must be between 1 and 12")
    .max(12, "Month must be between 1 and 12"),
);
const yearField = plainNumber("Year").pipe(
  z
    .number()
    .int("Invalid year")
    .min(2000, "Invalid year")
    .max(2100, "Invalid year"),
);

const Limit = SpendingLimitSchema.extend({
  categoryName: z
    .string()
    .min(1, "Category is required")
    .max(100, "Category name is too long")
    .transform(cleanCategoryName),
  amount: plainNumber("Amount").pipe(
    z
      .number()
      .positive("Amount must be positive")
      .max(MAX_AMOUNT, "Amount is too large"),
  ),
  month: monthField,
  year: yearField,
});

const Period = z.object({ month: monthField, year: yearField });

function asRecord(input: unknown): Record<string, unknown> {
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    throw new ValidationError("Invalid JSON body");
  }
  return input as Record<string, unknown>;
}

/** The user's limits for a month. A missing or out-of-range month or year is a ValidationError. */
export async function listSpendingLimits(
  userId: string,
  month: unknown,
  year: unknown,
) {
  const parse = Period.safeParse({ month, year });
  if (!parse.success) {
    throw new ValidationError(
      month == null || year == null
        ? "month and year query params are required"
        : parse.error.issues[0].message,
    );
  }
  return db.spending_limit.findMany({
    where: { userId, ...parse.data },
    orderBy: { categoryName: "asc" },
  });
}

/**
 * Sets the limit for a category and month, creating it or replacing the
 * amount. The (category, month, year) key is what identifies a limit, so a
 * different category is a different limit.
 */
export async function upsertSpendingLimit(userId: string, input: unknown) {
  const parse = Limit.safeParse(asRecord(input));
  if (!parse.success) throw new ValidationError(parse.error.issues[0].message);
  const { categoryName, amount, month, year } = parse.data;
  // The schema checks the length before it strips tags and trims
  if (!categoryName) throw new ValidationError("Category is required");

  // A limit is for a category the user has that can hold expenses. "food"
  // finds "Food" (names are unique ignoring case), and the limit is stored
  // under the category's own spelling so it matches its transactions.
  const category = await db.category.findFirst({
    where: { userId, name: { equals: categoryName, mode: "insensitive" } },
  });
  if (!category) throw new ValidationError("Category not found");
  if (
    category.name === TRANSFER_CATEGORY ||
    (category.type !== "expense" && category.type !== "both")
  ) {
    throw new ValidationError(
      "A spending limit can only be set on an expense category",
    );
  }

  return db.spending_limit.upsert({
    where: {
      userId_categoryName_month_year: {
        userId,
        categoryName: category.name,
        month,
        year,
      },
    },
    update: { amount },
    create: { userId, categoryName: category.name, amount, month, year },
  });
}

export async function deleteSpendingLimit(userId: string, id: string) {
  const { count } = await db.spending_limit.deleteMany({
    where: { id, userId },
  });
  if (count === 0) throw new NotFoundError("Spending limit not found");
}
