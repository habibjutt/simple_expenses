import { test, expect } from "@playwright/test";
import { seedApiUser } from "../fixtures/api";
import { dashboardSchema } from "@simple-expenses/types";
import {
  billTotals,
  dashboardTotals,
} from "../../lib/services/dashboard-totals";

// GET /api/v1/dashboard returns the web dashboard's data, calculated by the
// server (lib/services/dashboard.ts), plus the user's currency and totals.

test("requires a token", async ({ request }) => {
  const res = await request.get("/api/v1/dashboard");
  expect(res.status()).toBe(401);
});

test("an empty user gets empty lists and zero totals", async ({ request }) => {
  const user = await seedApiUser(request);
  const res = await request.get("/api/v1/dashboard", {
    headers: user.authHeaders,
  });
  expect(res.status()).toBe(200);
  const body = dashboardSchema.parse(await res.json());
  expect(body.creditCards).toEqual([]);
  expect(body.bankAccounts).toEqual([]);
  expect(body.invoices).toEqual([]);
  expect(body.nextBills).toEqual([]);
  expect(body.hasTransactions).toBe(false);
  expect(body.totals).toMatchObject({
    currency: body.preferredCurrency,
    bankBalance: 0,
    creditAvailable: 0,
    cardDebt: 0,
    netWorth: 0,
    excludedCurrencies: [],
  });
});

test("shape and numbers for a user with a card, an account and transactions", async ({
  request,
}) => {
  const user = await seedApiUser(request, { planState: "premium" });
  const h = user.authHeaders;
  const create = async (path: string, data: Record<string, unknown>) => {
    const res = await request.post(path, { headers: h, data });
    expect(res.status(), await res.text()).toBe(201);
    return res.json();
  };

  await create("/api/v1/categories", {
    name: "Dash Expense",
    color: "#f97316",
    icon: "tag",
    type: "expense",
  });
  const account = await create("/api/v1/bank-accounts", {
    name: "Main",
    initialBalance: 1000,
  });
  const card = await create("/api/v1/credit-cards", {
    name: "Visa",
    billGenerationDate: 1,
    paymentDate: 10,
    cardLimit: 2000,
  });
  const date = new Date().toISOString().slice(0, 10);
  await create("/api/v1/transactions", {
    name: "Lunch",
    amount: 100,
    date,
    category: "Dash Expense",
    bankAccountId: account.id,
  });
  await create("/api/v1/transactions", {
    name: "Shoes",
    amount: 300,
    date,
    category: "Dash Expense",
    creditCardId: card.id,
  });

  const res = await request.get("/api/v1/dashboard", { headers: h });
  expect(res.status()).toBe(200);
  const body = dashboardSchema.parse(await res.json());

  const me = await (
    await request.get("/api/v1/auth/me", { headers: h })
  ).json();
  expect(body.preferredCurrency).toBe(me.preferredCurrency);

  expect(body.hasTransactions).toBe(true);
  expect(body.bankAccounts.map((a) => a.id)).toEqual([account.id]);
  expect(body.creditCards.map((c) => c.id)).toEqual([card.id]);
  expect(body.bankAccounts[0].currentBalance).toBe(900);
  expect(body.creditCards[0].availableBalance).toBe(1700);

  // Totals: the card owes limit - available = 300; net worth is bank - debt
  expect(body.totals).toEqual({
    currency: body.preferredCurrency,
    bankBalance: 900,
    creditAvailable: 1700,
    cardDebt: 300,
    netWorth: 600,
    excludedCurrencies: [],
  });

  // One upcoming bill per card, for the card's own purchases
  expect(body.nextBills).toHaveLength(1);
  expect(body.nextBills[0].cardId).toBe(card.id);
  expect(Number.isNaN(Date.parse(body.nextBills[0].nextPaymentDueDate))).toBe(
    false,
  );
});

test("bill dates are UTC midnight, whatever time zone the server runs in", async ({
  request,
}) => {
  const user = await seedApiUser(request, { planState: "premium" });
  const h = user.authHeaders;
  const put = await request.put("/api/v1/auth/currency", {
    headers: h,
    data: { currency: "USD" },
  });
  expect(put.status()).toBe(200);
  const post = async (path: string, data: Record<string, unknown>) => {
    const res = await request.post(path, { headers: h, data });
    expect(res.status(), await res.text()).toBe(201);
    return res.json();
  };
  await post("/api/v1/categories", {
    name: "Dash Expense",
    color: "#f97316",
    icon: "tag",
    type: "expense",
  });
  const card = await post("/api/v1/credit-cards", {
    name: "Bill day 31",
    billGenerationDate: 31,
    paymentDate: 28,
    cardLimit: 1000,
    currency: "USD",
  });
  await post("/api/v1/transactions", {
    name: "Groceries",
    amount: 80,
    date: "2026-10-10",
    category: "Dash Expense",
    creditCardId: card.id,
  });

  const res = await request.get("/api/v1/dashboard", { headers: h });
  expect(res.status()).toBe(200);
  const body = dashboardSchema.parse(await res.json());
  expect(body.preferredCurrency).toBe("USD");

  // Dates serialised by the server, before the schema turns them into anything else
  const raw = (await (
    await request.get("/api/v1/dashboard", { headers: h })
  ).json()) as {
    invoices: Record<string, string>[];
    nextBills: Record<string, string>[];
  };
  const dates = [
    ...raw.invoices.flatMap((i) => [
      i.billStartDate,
      i.billEndDate,
      i.paymentDueDate,
    ]),
    ...raw.nextBills.flatMap((b) => [
      b.nextBillStartDate,
      b.nextBillEndDate,
      b.nextPaymentDueDate,
    ]),
  ];
  expect(dates.length).toBeGreaterThan(0);
  for (const d of dates) expect(d).toMatch(/T00:00:00\.000Z$/);
  // Payment day 28 exists in every month, so the due date is the 28th in UTC
  expect(new Date(raw.nextBills[0].nextPaymentDueDate).getUTCDate()).toBe(28);
  for (const i of raw.invoices)
    expect(new Date(i.paymentDueDate).getUTCDate()).toBe(28);
});

test("totals add up only the preferred currency and list what they leave out", async ({
  request,
}) => {
  const user = await seedApiUser(request, { planState: "premium" });
  const h = user.authHeaders;
  await request.put("/api/v1/auth/currency", {
    headers: h,
    data: { currency: "USD" },
  });
  const post = async (path: string, data: Record<string, unknown>) => {
    const res = await request.post(path, { headers: h, data });
    expect(res.status(), await res.text()).toBe(201);
    return res.json();
  };
  await post("/api/v1/bank-accounts", {
    name: "Dollars",
    initialBalance: 500,
    currency: "USD",
  });
  await post("/api/v1/bank-accounts", {
    name: "Euros",
    initialBalance: 300,
    currency: "EUR",
  });
  await post("/api/v1/credit-cards", {
    name: "Euro card",
    billGenerationDate: 1,
    paymentDate: 10,
    cardLimit: 2000,
    currency: "EUR",
  });

  const res = await request.get("/api/v1/dashboard", { headers: h });
  const body = dashboardSchema.parse(await res.json());
  expect(body.totals).toEqual({
    currency: "USD",
    bankBalance: 500,
    creditAvailable: 0,
    cardDebt: 0,
    netWorth: 500,
    excludedCurrencies: ["EUR"],
  });
  // The web dashboard computes its headline figures with the same function
  expect(dashboardTotals(body, body.preferredCurrency)).toEqual(body.totals);
});

test("bill totals keep other currencies out of the preferred one", () => {
  const creditCards = [
    { id: "usd", currency: "USD" },
    { id: "eur", currency: "EUR" },
    { id: "usd2", currency: "USD" },
  ];
  expect(
    billTotals(
      {
        creditCards,
        invoices: [
          { cardId: "usd", totalAmount: 100 },
          { cardId: "eur", totalAmount: 40 },
        ],
        nextBills: [
          { cardId: "usd", totalAmount: 10 },
          { cardId: "usd2", totalAmount: 5 },
          { cardId: "eur", totalAmount: 60 },
        ],
      },
      "USD",
    ),
  ).toEqual({
    currency: "USD",
    billsDue: 100,
    upcoming: 15,
    other: [{ currency: "EUR", billsDue: 40, upcoming: 60 }],
  });
});
