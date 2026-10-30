"use server";

import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import * as reports from "@/lib/services/reports";

async function getUserId() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) throw new Error("Unauthorized");
  return session.user.id;
}

export type CategoryStat = reports.CategoryStat;
export type MonthlyData = reports.MonthlyData;
export type BudgetVsActual = reports.BudgetVsActual;

// The numbers come from lib/services/reports.ts, which the v1 API and the
// CSV exports use as well.

export async function getReportData(month: number, year: number) {
  return reports.getReportData(await getUserId(), month, year);
}

export async function getMonthlyTrend(year: number): Promise<MonthlyData[]> {
  return reports.getMonthlyTrend(await getUserId(), year);
}

export async function getBudgetVsActual(
  month: number,
  year: number,
): Promise<BudgetVsActual[]> {
  return reports.getBudgetVsActual(await getUserId(), month, year);
}
