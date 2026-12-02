import { getApiUser, api } from "@/lib/api-auth";
import { db } from "@/lib/db";
import { toCsvRow } from "@/lib/csv";
import { checkCanExport } from "@/lib/plan-guards";
import {
  getBudgetVsActual,
  getMonthlyTrend,
  getReportData,
} from "@/lib/services/reports";

type Tab = "categories" | "trend" | "budget";

function csvResponse(lines: string[], filename: string) {
  return new Response(`﻿${lines.join("\r\n")}`, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "private, no-store",
    },
  });
}

// GET /api/v1/reports/export?tab=categories|trend|budget&month=&year=
// The numbers come from lib/services/reports.ts, so they match the report screens.
export async function GET(request: Request) {
  const user = await getApiUser(request);
  if (!user) return api.unauthorized();

  // Plan limit check
  const guard = await checkCanExport(user.id, "csv");
  if (!guard.allowed) return api.planLimit(guard);

  const { searchParams } = new URL(request.url);
  const tab = (searchParams.get("tab") ?? "") as Tab;
  const monthStr = searchParams.get("month");
  const yearStr = searchParams.get("year");
  const month = monthStr != null ? Number(monthStr) : NaN;
  const year = yearStr != null ? Number(yearStr) : NaN;

  if (tab !== "categories" && tab !== "trend" && tab !== "budget")
    return api.badRequest('tab must be "categories", "trend", or "budget"');

  const dbUser = await db.user.findUnique({
    where: { id: user.id },
    select: { preferredCurrency: true },
  });
  const currency = dbUser?.preferredCurrency ?? "AED";

  if (tab === "trend") {
    if (!yearStr || Number.isNaN(year) || year < 1900 || year > 2100)
      return api.badRequest("year is required for trend export");

    const lines = [
      toCsvRow(["Month", "Income", "Expenses", "Net", "Year", "Currency"]),
    ];
    for (const m of await getMonthlyTrend(user.id, year)) {
      lines.push(
        toCsvRow([
          m.month,
          m.income,
          m.expenses,
          m.income - m.expenses,
          year,
          currency,
        ]),
      );
    }
    return csvResponse(lines, `report-trend-${year}.csv`);
  }

  if (
    !monthStr ||
    !yearStr ||
    Number.isNaN(month) ||
    Number.isNaN(year) ||
    month < 1 ||
    month > 12 ||
    year < 1900 ||
    year > 2100
  )
    return api.badRequest("month and year are required (1–12 and valid year)");

  const mPad = String(month).padStart(2, "0");

  if (tab === "categories") {
    const { totalIncome, totalExpenses, expenseStats, incomeStats } =
      await getReportData(user.id, month, year);

    const lines = [
      toCsvRow(["RowType", "Category", "Amount", "Percent", "Currency"]),
      toCsvRow(["SUMMARY", "Total Income", totalIncome, "", currency]),
      toCsvRow(["SUMMARY", "Total Expenses", totalExpenses, "", currency]),
      toCsvRow(["SUMMARY", "Net", totalIncome - totalExpenses, "", currency]),
    ];
    for (const { category, amount } of expenseStats) {
      const pct =
        totalExpenses > 0 ? ((amount / totalExpenses) * 100).toFixed(2) : "";
      lines.push(toCsvRow(["EXPENSE", category, amount, pct, currency]));
    }
    for (const { category, amount } of incomeStats) {
      const pct =
        totalIncome > 0 ? ((amount / totalIncome) * 100).toFixed(2) : "";
      lines.push(toCsvRow(["INCOME", category, amount, pct, currency]));
    }
    return csvResponse(lines, `report-categories-${year}-${mPad}.csv`);
  }

  /* budget */
  const lines = [
    toCsvRow([
      "Category",
      "Budget",
      "Actual",
      "Variance",
      "PercentUsed",
      "Currency",
    ]),
  ];
  for (const row of await getBudgetVsActual(user.id, month, year)) {
    const pctUsed =
      row.budget > 0 ? ((row.actual / row.budget) * 100).toFixed(2) : "";
    lines.push(
      toCsvRow([
        row.category,
        row.budget,
        row.actual,
        row.actual - row.budget,
        pctUsed,
        currency,
      ]),
    );
  }
  return csvResponse(lines, `report-budget-${year}-${mPad}.csv`);
}
