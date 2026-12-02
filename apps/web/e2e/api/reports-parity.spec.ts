import { test, expect, type APIRequestContext } from "@playwright/test";
import { seedApiUser, type ApiUser } from "../fixtures/api";

// Every report number comes from lib/services/reports.ts: the v1 summary, trend
// and budget routes, the report CSV exports and (through the same functions) the
// web reports page and dashboard. A transfer is neither spending nor earning,
// and an installment purchase counts once, as its installments, never as the
// parent row that carries the full amount as well.
//
// Fixed dates (March 2025), so the numbers don't depend on today's date. The
// 12 installments of the purchase run from March 2025 into early 2026.

const EXPENSE = "Parity Expense";
const INCOME = "Parity Income";
const PURCHASE = "Parity Purchase";
const MONTH = 3;
const YEAR = 2025;
const DATE = "2025-03-15";

type Tx = {
  id: string;
  amount: number;
  category: string;
  date: string;
  installmentNumber: number | null;
};

async function post<T>(
  request: APIRequestContext,
  user: ApiUser,
  path: string,
  data: Record<string, unknown>,
  status = 201,
): Promise<T> {
  const res = await request.post(path, { headers: user.authHeaders, data });
  expect(res.status(), await res.text()).toBe(status);
  return res.json();
}

async function get<T>(
  request: APIRequestContext,
  user: ApiUser,
  path: string,
): Promise<T> {
  const res = await request.get(path, { headers: user.authHeaders });
  expect(res.status(), await res.text()).toBe(200);
  return res.json();
}

async function csv(
  request: APIRequestContext,
  user: ApiUser,
  path: string,
): Promise<string[][]> {
  const res = await request.get(path, { headers: user.authHeaders });
  expect(res.status(), await res.text()).toBe(200);
  // No cell has a comma or quote, so splitting on "," is enough.
  return (await res.text())
    .replace(/^﻿/, "")
    .split("\r\n")
    .filter(Boolean)
    .map((line) => line.split(","));
}

const limit = (
  request: APIRequestContext,
  user: ApiUser,
  categoryName: string,
  month: number,
) =>
  post(
    request,
    user,
    "/api/v1/spending-limits",
    { categoryName, amount: 500, month, year: YEAR },
    200,
  );

async function setup(request: APIRequestContext) {
  const user = await seedApiUser(request, { planState: "premium" });
  for (const [name, type] of [
    [EXPENSE, "expense"],
    [INCOME, "income"],
    [PURCHASE, "expense"],
  ]) {
    await post(request, user, "/api/v1/categories", {
      name,
      color: "#f97316",
      icon: "tag",
      type,
    });
  }
  const a = await post<{ id: string }>(request, user, "/api/v1/bank-accounts", {
    name: "Main",
    initialBalance: 5000,
  });
  const b = await post<{ id: string }>(request, user, "/api/v1/bank-accounts", {
    name: "Savings",
    initialBalance: 5000,
  });
  const card = await post<{ id: string }>(
    request,
    user,
    "/api/v1/credit-cards",
    {
      name: "Visa",
      billGenerationDate: 1,
      paymentDate: 10,
      cardLimit: 10000,
    },
  );

  const tx = (data: Record<string, unknown>) =>
    post(request, user, "/api/v1/transactions", { date: DATE, ...data });
  await tx({
    name: "Groceries",
    amount: 200,
    category: EXPENSE,
    bankAccountId: a.id,
  });
  await tx({
    name: "Salary",
    amount: -1000,
    category: INCOME,
    bankAccountId: a.id,
  });
  await tx({
    name: "Laptop",
    amount: 1200,
    category: PURCHASE,
    creditCardId: card.id,
    installments: 12,
  });
  await post(
    request,
    user,
    "/api/v1/transactions/transfer",
    { fromBankAccountId: a.id, toBankAccountId: b.id, amount: 500, date: DATE },
    200,
  );

  await limit(request, user, EXPENSE, MONTH);
  return user;
}

test("summary, trend, budget and the CSV exports agree and ignore transfers and installment parents", async ({
  request,
}) => {
  const user = await setup(request);

  // What the data holds, read from the transaction list (which hides parents)
  const rows = await get<Tx[]>(request, user, "/api/v1/transactions");
  const transferLegs = rows.filter((r) => r.category === "Transfer");
  const installments = rows.filter((r) => r.category === PURCHASE);
  expect(transferLegs).toHaveLength(2);
  expect(installments).toHaveLength(12);
  // The month the first installment falls in (the card's first billing cycle)
  const firstMonth = installments.map((r) => r.date.slice(0, 7)).sort()[0];
  expect(firstMonth.startsWith("2025-")).toBe(true);
  const purchaseMonth = Number(firstMonth.slice(5));
  await limit(request, user, PURCHASE, purchaseMonth);
  const inMonth = (m: number) =>
    installments
      .filter(
        (r) => Number(r.date.slice(5, 7)) === m && r.date.startsWith("2025"),
      )
      .reduce((s, r) => s + r.amount, 0);
  const marchInstallments = inMonth(MONTH);
  const purchaseMonthInstallments = inMonth(purchaseMonth);
  expect(purchaseMonthInstallments).toBeGreaterThan(0);

  const expectedExpense = 200 + marchInstallments;
  const expectedIncome = 1000;

  // Summary
  const summary = await get<{
    summary: { category: string; expense: number; income: number }[];
    totalExpense: number;
    totalIncome: number;
  }>(request, user, `/api/v1/reports/summary?month=${MONTH}&year=${YEAR}`);
  expect(summary.totalExpense).toBeCloseTo(expectedExpense, 2);
  expect(summary.totalIncome).toBeCloseTo(expectedIncome, 2);
  expect(summary.summary.map((c) => c.category)).not.toContain("Transfer");
  // Income-only categories aren't spending: no zero-expense rows in the list
  expect(summary.summary.map((c) => c.category)).not.toContain(INCOME);
  expect(summary.summary.every((c) => c.expense > 0)).toBe(true);

  // The month with the first installment holds that installment, not the 1,200
  const summaryP = await get<{
    summary: { category: string; expense: number }[];
  }>(
    request,
    user,
    `/api/v1/reports/summary?month=${purchaseMonth}&year=${YEAR}`,
  );
  expect(
    summaryP.summary.find((c) => c.category === PURCHASE)?.expense,
  ).toBeCloseTo(purchaseMonthInstallments, 2);
  expect(purchaseMonthInstallments).toBeLessThan(1200);

  // Trend: March agrees, and over the whole life of the purchase it adds up to
  // the purchase once (1200), not twice
  const trend2025 = await get<{
    trend: { month: number; expense: number; income: number }[];
  }>(request, user, `/api/v1/reports/trend?year=${YEAR}`);
  const trend2026 = await get<{
    trend: { month: number; expense: number; income: number }[];
  }>(request, user, `/api/v1/reports/trend?year=${YEAR + 1}`);
  expect(trend2025.trend).toHaveLength(12);
  expect(trend2025.trend[MONTH - 1].expense).toBeCloseTo(expectedExpense, 2);
  expect(trend2025.trend[MONTH - 1].income).toBeCloseTo(expectedIncome, 2);
  const allTrend = [...trend2025.trend, ...trend2026.trend];
  expect(allTrend.reduce((s, m) => s + m.expense, 0)).toBeCloseTo(
    200 + 1200,
    2,
  );
  expect(allTrend.reduce((s, m) => s + m.income, 0)).toBeCloseTo(1000, 2);

  // Budget
  const budgetOf = (m: number) =>
    get<{ budget: { category: string; limit: number; actual: number }[] }>(
      request,
      user,
      `/api/v1/reports/budget?month=${m}&year=${YEAR}`,
    );
  const march = await budgetOf(MONTH);
  expect(march.budget.find((b) => b.category === EXPENSE)?.actual).toBeCloseTo(
    200,
    2,
  );
  const purchaseBudget = await budgetOf(purchaseMonth);
  expect(
    purchaseBudget.budget.find((b) => b.category === PURCHASE)?.actual,
  ).toBeCloseTo(purchaseMonthInstallments, 2);

  // CSV: categories tab (the function behind the web reports page)
  const categories = await csv(
    request,
    user,
    `/api/v1/reports/export?tab=categories&month=${MONTH}&year=${YEAR}`,
  );
  const summaryRow = (label: string) =>
    Number(categories.find((r) => r[0] === "SUMMARY" && r[1] === label)?.[2]);
  expect(summaryRow("Total Expenses")).toBeCloseTo(expectedExpense, 2);
  expect(summaryRow("Total Income")).toBeCloseTo(expectedIncome, 2);
  expect(categories.map((r) => r[1])).not.toContain("Transfer");

  // CSV: trend tab
  const trendCsv = await csv(
    request,
    user,
    `/api/v1/reports/export?tab=trend&year=${YEAR}`,
  );
  const mar = trendCsv.find((r) => r[0] === "Mar")!;
  expect(Number(mar[1])).toBeCloseTo(expectedIncome, 2);
  expect(Number(mar[2])).toBeCloseTo(expectedExpense, 2);

  // CSV: budget tab
  const budgetCsv = await csv(
    request,
    user,
    `/api/v1/reports/export?tab=budget&month=${purchaseMonth}&year=${YEAR}`,
  );
  const purchaseRow = budgetCsv.find((r) => r[0] === PURCHASE)!;
  expect(Number(purchaseRow[2])).toBeCloseTo(purchaseMonthInstallments, 2);

  // The transaction CSV is a list: it keeps the two transfer legs and the 12
  // installments, and has no row for the 1,200 parent
  const list = await csv(request, user, "/api/v1/transactions/export");
  const [header, ...body] = list;
  const amountCol = header.indexOf("Amount");
  const categoryCol = header.indexOf("Category");
  expect(body.filter((r) => r[categoryCol] === "Transfer")).toHaveLength(2);
  expect(body.filter((r) => r[categoryCol] === PURCHASE)).toHaveLength(12);
  expect(body.some((r) => Number(r[amountCol]) === 1200)).toBe(false);
});

test("report routes refuse a month or year that isn't one", async ({
  request,
}) => {
  const user = await seedApiUser(request, { planState: "premium" });
  for (const path of [
    "/api/v1/reports/summary?month=13&year=2025",
    "/api/v1/reports/summary?month=abc&year=2025",
    "/api/v1/reports/budget?month=0&year=2025",
    "/api/v1/reports/trend?year=99999",
    // Number() reads these as 10 and 2000; only plain whole numbers are months and years
    "/api/v1/reports/summary?month=1e1&year=2025",
    "/api/v1/reports/budget?month=1e1&year=2025",
    "/api/v1/reports/trend?year=2e3",
  ]) {
    const res = await request.get(path, { headers: user.authHeaders });
    expect(res.status(), path).toBe(400);
  }
});

test("the transactions export takes a month and a year together, or neither", async ({
  request,
}) => {
  const user = await seedApiUser(request, { planState: "premium" });
  for (const path of [
    "/api/v1/transactions/export?month=3",
    "/api/v1/transactions/export?year=2025",
    "/api/v1/transactions/export?month=1e1&year=2025",
    "/api/v1/transactions/export?month=3&year=2e3",
  ]) {
    const res = await request.get(path, { headers: user.authHeaders });
    expect(res.status(), path).toBe(400);
  }
  for (const path of [
    "/api/v1/transactions/export",
    "/api/v1/transactions/export?month=3&year=2025",
  ]) {
    const res = await request.get(path, { headers: user.authHeaders });
    expect(res.status(), path).toBe(200);
  }
});
