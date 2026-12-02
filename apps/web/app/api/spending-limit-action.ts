"use server";

import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { db as prisma } from "@/lib/db";
import * as limitService from "@/lib/services/spending-limits";
import { toActionError } from "@/lib/services/errors";
import type { ActionResult } from "@/lib/validations";

export type SpendingLimit = {
  id: string;
  categoryName: string;
  amount: number;
  month: number;
  year: number;
  userId: string;
};

async function getSession() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) throw new Error("Unauthorized");
  return session;
}

export async function getSpendingLimits(month: number, year: number) {
  const session = await getSession();
  return prisma.spending_limit.findMany({
    where: { userId: session.user.id, month, year },
    orderBy: { categoryName: "asc" },
  });
}

export async function upsertSpendingLimit(data: {
  categoryName: string;
  amount: number;
  month: number;
  year: number;
}): Promise<ActionResult> {
  const session = await getSession();
  try {
    await limitService.upsertSpendingLimit(session.user.id, data);
  } catch (error) {
    return toActionError(error);
  }
}

export async function deleteSpendingLimit(id: string) {
  const session = await getSession();
  await limitService.deleteSpendingLimit(session.user.id, id);
}
