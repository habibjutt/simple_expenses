"use server";

import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { db as prisma } from "@/lib/db";
import type { Category } from "@/lib/category-data";
import * as categoryService from "@/lib/services/categories";
import {
  CategorySchema,
  UpdateCategorySchema,
} from "@/lib/validations/category";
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
  const parse = CategorySchema.safeParse(data);
  if (!parse.success) {
    return { error: parse.error.issues[0].message };
  }
  await prisma.category.create({
    data: {
      ...parse.data,
      userId: session.user.id,
    },
  });
}

export async function updateCategory(
  id: string,
  data: { name?: string; color?: string; icon?: string; type?: string },
): Promise<ActionResult> {
  const session = await getSession();
  const parse = UpdateCategorySchema.safeParse(data);
  if (!parse.success) {
    return { error: parse.error.issues[0].message };
  }
  const existing = await prisma.category.findFirst({
    where: { id, userId: session.user.id },
  });
  if (!existing) throw new Error("Category not found");
  await prisma.category.update({ where: { id }, data: parse.data });
}

export async function deleteCategory(id: string): Promise<void> {
  const session = await getSession();
  const existing = await prisma.category.findFirst({
    where: { id, userId: session.user.id },
  });
  if (!existing) throw new Error("Category not found");
  await prisma.category.delete({ where: { id } });
}

// New users already get the defaults at sign-up (databaseHooks in lib/auth.ts).
// The dashboard and categories pages still call this as a fallback, for
// accounts that predate the hook or whose seeding failed.
export async function seedDefaultCategories(): Promise<void> {
  const session = await getSession();
  await categoryService.seedDefaultCategories(session.user.id);
}
