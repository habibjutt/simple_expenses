/**
 * lib/services/category-crud.ts
 *
 * Listing, creating, renaming and deleting a user's categories. The server
 * actions (app/api/category-action.ts) and the v1 routes (app/api/v1/categories)
 * both call these. Failures are thrown as the ServiceErrors in ./errors.
 *
 * This lives apart from ./categories because that file is imported by
 * lib/auth.ts (seeding at sign-up) and so can't import ./errors.
 */

import { z } from "zod";
import { db } from "@/lib/db";
import { sanitizeString } from "@/lib/sanitize";
import { CategorySchema } from "@/lib/validations/category";
import {
  NotFoundError,
  ServiceError,
  ValidationError,
  toApiResponse,
} from "./errors";

/** The category transfers between accounts are filed under (see transactions.ts). */
export const TRANSFER_CATEGORY = "Transfer";

const RESERVED_MESSAGE =
  'The "Transfer" category is used by transfers between your accounts and can\'t be created, renamed or deleted.';

/** The name is taken: v1 answers 409. */
export class ConflictError extends ServiceError {}

/** The v1 response for a failed category call: 409 for a taken name, else toApiResponse's. */
export function categoryErrorResponse(error: unknown): Response {
  if (error instanceof ConflictError) {
    return Response.json({ error: error.message }, { status: 409 });
  }
  return toApiResponse(error);
}

/**
 * Characters that show nothing: zero-width space and non-joiner, bidi marks,
 * word joiner, soft hyphen, byte-order mark. "Transfer" + U+200B must be the
 * same name as "Transfer", so they are stripped before names are compared or
 * stored.
 */
const INVISIBLE_RE =
  /[\u00AD\u200B\u200C\u200E\u200F\u202A-\u202E\u2060-\u2064\u2066-\u2069\uFEFF]/g;

/**
 * A zero-width joiner (U+200D) outside an emoji sequence. Inside one it is part
 * of the glyph (\uD83D\uDC68\u200D\uD83D\uDC69\u200D\uD83D\uDC67), so it stays; anywhere else it is invisible and goes.
 */
const STRAY_ZWJ_RE =
  /(?<![\p{Extended_Pictographic}\p{Emoji_Modifier}\uFE0F])\u200D|\u200D(?!\p{Extended_Pictographic})/gu;

/** A category name as stored: no tags, no invisible characters, trimmed. */
export function cleanCategoryName(input: string): string {
  return sanitizeString(
    input.replace(INVISIBLE_RE, "").replace(STRAY_ZWJ_RE, ""),
  );
}

const Create = CategorySchema.extend({
  name: z
    .string()
    .min(1, "Name is required")
    .max(100, "Name is too long")
    .transform(cleanCategoryName),
  color: z.string().min(1, "Color is required").max(32, "Color is too long"),
  icon: z
    .string()
    .min(1, "Icon is required")
    .max(50, "Icon is too long")
    .transform(sanitizeString),
});
const Update = Create.partial();

function asRecord(input: unknown): Record<string, unknown> {
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    throw new ValidationError("Invalid JSON body");
  }
  return input as Record<string, unknown>;
}

/** A transaction belongs to a user through its card or its account. */
function usingCategory(userId: string, category: string) {
  return {
    category,
    OR: [{ creditCard: { userId } }, { bankAccount: { userId } }],
  };
}

function isUniqueViolation(error: unknown) {
  return (
    typeof error === "object" &&
    error !== null &&
    (error as { code?: unknown }).code === "P2002"
  );
}

function isReserved(name: string) {
  return name.toLowerCase() === TRANSFER_CATEGORY.toLowerCase();
}

type Tx = Parameters<Parameters<typeof db.$transaction>[0]>[0];

/**
 * Takes a per-user lock until the transaction ends, so two requests naming the
 * same category in different cases can't both pass the check below (the
 * database constraint only catches an exact match).
 */
async function lockUserCategories(tx: Tx, userId: string) {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${"categories:" + userId}))`;
}

/** The user's category with this name, ignoring case, other than `exceptId`. */
async function findTaken(
  tx: Tx,
  userId: string,
  name: string,
  exceptId?: string,
) {
  return tx.category.findFirst({
    where: {
      userId,
      name: { equals: name, mode: "insensitive" },
      ...(exceptId ? { NOT: { id: exceptId } } : {}),
    },
  });
}

function taken(name: string) {
  return new ConflictError(`A category named "${name}" already exists`);
}

export type CategoryType = "expense" | "income" | "both";

/** The user's categories, optionally only those usable for a type ("both" always is). */
export async function listCategories(userId: string, type?: string | null) {
  if (type && !["expense", "income", "both"].includes(type)) {
    throw new ValidationError("type must be one of: expense, income, both");
  }
  return db.category.findMany({
    where: type ? { userId, OR: [{ type }, { type: "both" }] } : { userId },
    orderBy: [{ type: "asc" }, { name: "asc" }],
  });
}

/** Adds a category. A name the user already has is a ConflictError. */
export async function createCategory(userId: string, input: unknown) {
  const parse = Create.safeParse(asRecord(input));
  if (!parse.success) throw new ValidationError(parse.error.issues[0].message);
  const data = parse.data;
  // The schema checks the length before it strips tags and trims
  if (!data.name) throw new ValidationError("Name is required");
  if (isReserved(data.name)) throw new ValidationError(RESERVED_MESSAGE);

  try {
    return await db.$transaction(async (tx) => {
      await lockUserCategories(tx, userId);
      if (await findTaken(tx, userId, data.name)) throw taken(data.name);
      return tx.category.create({ data: { ...data, userId } });
    });
  } catch (error) {
    if (isUniqueViolation(error)) throw taken(data.name);
    throw error;
  }
}

/**
 * Edits a category. Fields missing from `input` keep their value. Renaming it
 * also renames it on the user's transactions and spending limits, in the same
 * database transaction, so no history is left under a name that no longer exists.
 */
export async function updateCategory(
  userId: string,
  id: string,
  input: unknown,
) {
  const parse = Update.safeParse(asRecord(input));
  if (!parse.success) throw new ValidationError(parse.error.issues[0].message);
  const data = parse.data;
  if (data.name !== undefined && !data.name) {
    throw new ValidationError("Name is required");
  }

  const existing = await db.category.findFirst({ where: { id, userId } });
  if (!existing) throw new NotFoundError("Category not found");

  const renamed = data.name !== undefined && data.name !== existing.name;
  if (renamed && (isReserved(existing.name) || isReserved(data.name!))) {
    throw new ValidationError(RESERVED_MESSAGE);
  }
  // Transfers rely on this category holding both directions; only its look can change
  if (
    isReserved(existing.name) &&
    data.type !== undefined &&
    data.type !== existing.type
  ) {
    throw new ValidationError(
      'The type of the "Transfer" category can\'t be changed.',
    );
  }

  try {
    return await db.$transaction(async (tx) => {
      if (renamed) {
        await lockUserCategories(tx, userId);
        if (await findTaken(tx, userId, data.name!, id))
          throw taken(data.name!);
      }
      const updated = await tx.category.update({ where: { id }, data });
      if (renamed) {
        const oldName = existing.name;
        const newName = updated.name;
        await tx.transaction.updateMany({
          where: usingCategory(userId, oldName),
          data: { category: newName },
        });

        // A limit is unique per (category, month, year). Where the new name
        // already has one, it is left over from a category that was deleted
        // (a live category can't have this name), so drop that stale one and
        // keep the limit the user set on this category.
        const own = await tx.spending_limit.findMany({
          where: { userId, categoryName: oldName },
          select: { month: true, year: true },
        });
        if (own.length > 0) {
          await tx.spending_limit.deleteMany({
            where: { userId, categoryName: newName, OR: own },
          });
        }
        await tx.spending_limit.updateMany({
          where: { userId, categoryName: oldName },
          data: { categoryName: newName },
        });
      }
      return updated;
    });
  } catch (error) {
    if (isUniqueViolation(error)) throw taken(data.name!);
    throw error;
  }
}

/** How many of the user's transactions and spending limits use a category. */
export async function getCategoryUsage(userId: string, id: string) {
  const category = await db.category.findFirst({ where: { id, userId } });
  if (!category) throw new NotFoundError("Category not found");
  const [transactions, spendingLimits] = await Promise.all([
    // What the transaction list shows: an installment plan's hidden parent row
    // (installmentNumber 0) is not a transaction the user sees
    db.transaction.count({
      where: {
        AND: [
          usingCategory(userId, category.name),
          {
            OR: [{ installmentNumber: null }, { installmentNumber: { gt: 0 } }],
          },
        ],
      },
    }),
    db.spending_limit.count({ where: { userId, categoryName: category.name } }),
  ]);
  return { category, transactions, spendingLimits };
}

/**
 * Deletes a category. Its transactions and limits keep the name, so history
 * still reads the same; callers show getCategoryUsage's counts first.
 */
export async function deleteCategory(userId: string, id: string) {
  const category = await db.category.findFirst({ where: { id, userId } });
  if (!category) throw new NotFoundError("Category not found");
  if (isReserved(category.name)) throw new ValidationError(RESERVED_MESSAGE);
  await db.category.deleteMany({ where: { id, userId } });
}
