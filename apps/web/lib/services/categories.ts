import { db } from "@/lib/db";
import { DEFAULT_CATEGORIES } from "@/lib/category-data";

/**
 * Gives the user the default categories if they have none, and returns how many
 * it created. A user who already has categories, even one, gets nothing, so
 * calling this again is harmless and never undoes a rename or a delete.
 *
 * "Transfer" doesn't count: it can't be deleted (see category-crud.ts), so a
 * user who deleted every other category still has it and would otherwise never
 * get the defaults back. It is skipped as a duplicate when they are created.
 *
 * Categories are unique per (userId, name), so two calls racing past the count
 * can't create duplicates: the second inserts nothing.
 *
 * Keep this file free of imports from lib/auth (including lib/services/errors,
 * which reaches it through api-auth): lib/auth.ts calls this from a hook.
 */
export async function seedDefaultCategories(userId: string): Promise<number> {
  const existing = await db.category.count({
    where: { userId, NOT: { name: "Transfer" } },
  });
  if (existing > 0) return 0;

  const { count } = await db.category.createMany({
    data: DEFAULT_CATEGORIES.map((category) => ({ ...category, userId })),
    skipDuplicates: true,
  });
  return count;
}
