"use server";

import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import * as goalService from "@/lib/services/goals";
import { toActionError } from "@/lib/services/errors";
import type { ActionResult } from "@/lib/validations";

async function requireUser() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) throw new Error("Unauthorized");
  return session.user.id;
}

export type SavingsGoal = {
  id: string;
  name: string;
  targetAmount: number;
  currentAmount: number;
  color: string;
  deadline: Date | null;
  isCompleted: boolean;
  createdAt: Date;
};

export async function getSavingsGoals(): Promise<SavingsGoal[]> {
  const userId = await requireUser();
  const goals = await goalService.listGoals(userId);
  return goals.map((g) => ({
    ...g,
    targetAmount: Number(g.targetAmount),
    currentAmount: Number(g.currentAmount),
  }));
}

export async function createSavingsGoal(data: {
  name: string;
  targetAmount: number;
  color: string;
  deadline?: Date | null;
}): Promise<ActionResult> {
  const userId = await requireUser();
  try {
    await goalService.createGoal(userId, data);
  } catch (error) {
    return toActionError(error);
  }
}

export async function updateSavingsGoal(
  id: string,
  data: {
    name?: string;
    targetAmount?: number;
    currentAmount?: number;
    color?: string;
    deadline?: Date | null;
    // Ignored: whether a goal is complete follows from its two amounts
    isCompleted?: boolean;
  },
): Promise<ActionResult> {
  const userId = await requireUser();
  try {
    await goalService.updateGoal(userId, id, data);
  } catch (error) {
    return toActionError(error);
  }
}

export async function deleteSavingsGoal(id: string) {
  const userId = await requireUser();
  await goalService.deleteGoal(userId, id);
}

export async function addContribution(
  id: string,
  amount: number,
): Promise<ActionResult> {
  const userId = await requireUser();
  try {
    await goalService.contributeToGoal(userId, id, { amount });
  } catch (error) {
    return toActionError(error);
  }
}
