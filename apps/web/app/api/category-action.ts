"use server";

import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { db as prisma } from "@/lib/db";
import type { Category } from "@/lib/category-data";
import * as categoryService from "@/lib/services/categories";
import * as crud from "@/lib/services/category-crud";
import { toActionError } from "@/lib/services/errors";
import type { ActionResult } from "@/lib/validations";

export type { Category } from "@/lib/category-data";

async function getSession() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) throw new Error("Unauthorized");
  return session;
}

export async function getCategories(): Promise<Category[]> {
  const session = await getSession();
  const cats = await prisma.category.findMany({
    where: { userId: session.user.id },
    orderBy: [{ type: "asc" }, { name: "asc" }],
  });
  return cats;
}

export async function getCategoriesByType(
  type: "expense" | "income" | "both",
): Promise<Category[]> {
  const session = await getSession();
  const cats = await prisma.category.findMany({
    where: {
      userId: session.user.id,
      OR: [{ type }, { type: "both" }],
    },
    orderBy: { name: "asc" },
  });
  return cats;
}

export async function createCategory(data: {
  name: string;
  color: string;
  icon: string;
  type: string;
}): Promise<ActionResult> {
  const session = await getSession();
  try {
    await crud.createCategory(session.user.id, data);
  } catch (error) {
    return toActionError(error);
  }
}

export async function updateCategory(
  id: string,
  data: { name?: string; color?: string; icon?: string; type?: string },
): Promise<ActionResult> {
  const session = await getSession();
  try {
    await crud.updateCategory(session.user.id, id, data);
  } catch (error) {
    return toActionError(error);
  }
}

/** How many transactions and spending limits use a category, to warn before deleting it. */
export async function getCategoryUsage(
  id: string,
): Promise<{ transactions: number; spendingLimits: number }> {
  const session = await getSession();
  const { transactions, spendingLimits } = await crud.getCategoryUsage(
    session.user.id,
    id,
  );
  return { transactions, spendingLimits };
}

export async function deleteCategory(id: string): Promise<ActionResult> {
  const session = await getSession();
  try {
    await crud.deleteCategory(session.user.id, id);
  } catch (error) {
    return toActionError(error);
  }
}

// New users already get the defaults at sign-up (databaseHooks in lib/auth.ts).
// The dashboard and categories pages still call this as a fallback, for
// accounts that predate the hook or whose seeding failed.
export async function seedDefaultCategories(): Promise<void> {
  const session = await getSession();
  await categoryService.seedDefaultCategories(session.user.id);
}
