import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { ValidationError } from "@/lib/services/errors";

/**
 * The reporting rules, in one place (docs/expense-income-calculations.md).
 * The web reports page, the dashboard, the v1 summary/trend/budget routes and
 * the report CSV exports all read their numbers from here, so they agree.
 *
 * - positive amount = expense, negative = income
 * - transfers between the user's own accounts are not spending or earning
 * - an installment purchase is stored as a parent row (installmentNumber 0)
 *   carrying the full amount plus one row per installment; only the
 *   installments count, so the purchase is counted once
 * - stored dates are UTC-midnight calendar days, so months are UTC months
 */

export type CategoryStat = {
  category: string;
  amount: number;
  color: string;
  icon: string;
};

export type MonthlyData = {
  month: string;
  income: number;
  expenses: number;
};

export type BudgetVsActual = {
  category: string;
  budget: number;
  actual: number;
  color: string;
  icon: string;
};

export type CategoryTotals = {
  category: string;
  expense: number;
  income: number;
};

export type ReportData = {
  totalIncome: number;
  totalExpenses: number;
  expenseStats: CategoryStat[];
  incomeStats: CategoryStat[];
};

const MONTH_NAMES = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

const FALLBACK_COLORS = [
  "#f97316",
  "#ef4444",
  "#3b82f6",
  "#a855f7",
  "#22c55e",
  "#ec4899",
  "#06b6d4",
  "#84cc16",
  "#14b8a6",
  "#f59e0b",
  "#8b5cf6",
  "#64748b",
];

/** Throws a ValidationError unless month is 1-12 and year a plausible year. */
export function assertMonthYear(month: number, year: number) {
  if (!Number.isInteger(month) || month < 1 || month > 12)
    throw new ValidationError("month must be a number from 1 to 12");
  assertYear(year);
}

export function assertYear(year: number) {
  if (!Number.isInteger(year) || year < 1900 || year > 2100)
    throw new ValidationError("year must be a valid year");
}

/**
 * Reads an optional integer query parameter. Absent gives undefined; anything
 * but plain digits ("1e1", "0x10", " 3", "-1", "") is a ValidationError, since
 * Number() would accept those.
 */
export function parseIntegerParam(
  raw: string | null,
  name: string,
): number | undefined {
  if (raw === null) return undefined;
  if (!/^\d{1,6}$/.test(raw))
    throw new ValidationError(`${name} must be a whole number`);
  return Number(raw);
}

/** ?month=&year= of a v1 report route; absent values default to the current UTC month/year. */
export function parseMonthYearParams(searchParams: URLSearchParams) {
  const now = new Date();
  const month =
    parseIntegerParam(searchParams.get("month"), "month") ??
    now.getUTCMonth() + 1;
  const year =
    parseIntegerParam(searchParams.get("year"), "year") ?? now.getUTCFullYear();
  assertMonthYear(month, year);
  return { month, year };
}

/** ?year= of a v1 report route; absent defaults to the current UTC year. */
export function parseYearParam(searchParams: URLSearchParams) {
  const year =
    parseIntegerParam(searchParams.get("year"), "year") ??
    new Date().getUTCFullYear();
  assertYear(year);
  return year;
}

/** The UTC window [start, end) of a month (1-12). */
export function monthWindow(year: number, month: number) {
  return {
    start: new Date(Date.UTC(year, month - 1, 1)),
    end: new Date(Date.UTC(year, month, 1)),
  };
}

/**
 * The one filter for transactions that count in reports: the user's own cards
 * and accounts, dated in [start, end), no transfers, no installment parents.
 */
export function reportableTransactions(
  userId: string,
  start: Date,
  end: Date,
): Prisma.transactionWhereInput {
  return {
    date: { gte: start, lt: end },
    NOT: { category: "Transfer" },
    AND: [
      { OR: [{ creditCard: { userId } }, { bankAccount: { userId } }] },
      { OR: [{ installmentNumber: null }, { installmentNumber: { gt: 0 } }] },
    ],
  };
}

/** Expense and income per category for a month, largest expense first. */
export async function getCategoryTotals(
  userId: string,
  month: number,
  year: number,
): Promise<CategoryTotals[]> {
  assertMonthYear(month, year);
  const { start, end } = monthWindow(year, month);
  const transactions = await db.transaction.findMany({
    where: reportableTransactions(userId, start, end),
    select: { amount: true, category: true },
  });

  const byCategory = new Map<string, CategoryTotals>();
  for (const t of transactions) {
    const category = t.category || "Others";
    const entry = byCategory.get(category) ?? {
      category,
      expense: 0,
      income: 0,
    };
    if (t.amount < 0) entry.income += Math.abs(t.amount);
    else entry.expense += t.amount;
    byCategory.set(category, entry);
  }
  return Array.from(byCategory.values()).sort((a, b) => b.expense - a.expense);
}

async function categoryLooks(userId: string) {
  const categories = await db.category.findMany({ where: { userId } });
  return {
    color: new Map(categories.map((c) => [c.name, c.color])),
    icon: new Map(categories.map((c) => [c.name, c.icon])),
  };
}

/** Totals and per-category breakdown for a month (web reports and dashboard). */
export async function getReportData(
  userId: string,
  month: number,
  year: number,
): Promise<ReportData> {
  const [totals, looks] = await Promise.all([
    getCategoryTotals(userId, month, year),
    categoryLooks(userId),
  ]);

  let totalIncome = 0;
  let totalExpenses = 0;
  let colorIdx = 0;
  const expenseStats: CategoryStat[] = [];
  const incomeStats: CategoryStat[] = [];

  for (const t of totals) {
    totalIncome += t.income;
    totalExpenses += t.expense;
    if (t.expense > 0) {
      expenseStats.push({
        category: t.category,
        amount: t.expense,
        color:
          looks.color.get(t.category) ??
          FALLBACK_COLORS[colorIdx++ % FALLBACK_COLORS.length],
        icon: looks.icon.get(t.category) ?? "tag",
      });
    }
    if (t.income > 0) {
      incomeStats.push({
        category: t.category,
        amount: t.income,
        color: looks.color.get(t.category) ?? "#22c55e",
        icon: looks.icon.get(t.category) ?? "tag",
      });
    }
  }
  expenseStats.sort((a, b) => b.amount - a.amount);
  incomeStats.sort((a, b) => b.amount - a.amount);

  return { totalIncome, totalExpenses, expenseStats, incomeStats };
}

/** Income and expenses for each month (1-12) of a year. */
export async function getYearlyTrend(
  userId: string,
  year: number,
): Promise<{ month: number; income: number; expenses: number }[]> {
  assertYear(year);
  const transactions = await db.transaction.findMany({
    where: reportableTransactions(
      userId,
      new Date(Date.UTC(year, 0, 1)),
      new Date(Date.UTC(year + 1, 0, 1)),
    ),
    select: { amount: true, date: true },
  });

  const months = Array.from({ length: 12 }, (_, i) => ({
    month: i + 1,
    income: 0,
    expenses: 0,
  }));
  for (const t of transactions) {
    const entry = months[t.date.getUTCMonth()];
    if (t.amount < 0) entry.income += Math.abs(t.amount);
    else entry.expenses += t.amount;
  }
  return months;
}

/** getYearlyTrend with month names, for the web reports page. */
export async function getMonthlyTrend(
  userId: string,
  year: number,
): Promise<MonthlyData[]> {
  const months = await getYearlyTrend(userId, year);
  return months.map((m) => ({
    month: MONTH_NAMES[m.month - 1],
    income: m.income,
    expenses: m.expenses,
  }));
}

/** The month's spending limits against what was actually spent, biggest limit first. */
export async function getBudgetVsActual(
  userId: string,
  month: number,
  year: number,
): Promise<BudgetVsActual[]> {
  assertMonthYear(month, year);
  const limits = await db.spending_limit.findMany({
    where: { userId, month, year },
  });
  if (limits.length === 0) return [];

  const [totals, looks] = await Promise.all([
    getCategoryTotals(userId, month, year),
    categoryLooks(userId),
  ]);
  const actual = new Map(totals.map((t) => [t.category, t.expense]));

  let colorIdx = 0;
  return limits
    .map((limit) => ({
      category: limit.categoryName,
      budget: limit.amount,
      actual: actual.get(limit.categoryName) ?? 0,
      color:
        looks.color.get(limit.categoryName) ??
        FALLBACK_COLORS[colorIdx++ % FALLBACK_COLORS.length],
      icon: looks.icon.get(limit.categoryName) ?? "tag",
    }))
    .sort((a, b) => b.budget - a.budget);
}
