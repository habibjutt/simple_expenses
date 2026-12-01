import { test, expect, type APIRequestContext } from "@playwright/test";
import { seedApiUser, type ApiUser } from "../fixtures/api";

// Bills are lib/services/invoices.ts. The rule (decision D1): a card's bill for
// a billing period is its purchases of the previous window, in UTC. Paying moves
// money from a bank account to the card and adds a "Bill payment" row to the
// account (category Transfer, so reports don't count it as an expense).
//
// The card's bill day is tomorrow and its payment day the day after, so the
// current period ends this month and the bill is due in two days (it is on the
// dashboard and in the notifications). Its purchase is dated on last month's
// cut-off day, which belongs to the bill. Needs today to be day 26 or earlier.

const CATEGORY = "Invoice Test";
const SPEND = 100;
const LIMIT = 1000;
const BALANCE = 500;

const today = new Date();
const day = today.getUTCDate();
const iso = (y: number, m: number, d: number) =>
  new Date(Date.UTC(y, m, d)).toISOString().slice(0, 10);

type Bill = {
  id: string | null;
  creditCardId: string;
  billStartDate: string;
  billEndDate: string;
  paymentDueDate: string;
  totalAmount: number;
  paidAmount: number;
  previousBalanceOwed: number;
  creditFromPreviousMonth: number;
  remainingAmount: number;
  isPaid: boolean;
  creditCard: { name: string; currency: string };
};

test.skip(day > 26, "needs a bill day of tomorrow that exists in every month");

async function send<T>(
  request: APIRequestContext,
  user: ApiUser,
  method: "get" | "post" | "delete",
  path: string,
  data?: unknown,
  status = 200,
): Promise<T> {
  const res = await request[method](path, { headers: user.authHeaders, data });
  expect(res.status(), await res.text()).toBe(status);
  return status === 204 ? (undefined as T) : res.json();
}

async function setup(request: APIRequestContext) {
  const user = await seedApiUser(request, { planState: "premium" });
  await send(
    request,
    user,
    "post",
    "/api/v1/categories",
    {
      name: CATEGORY,
      color: "#f97316",
      icon: "tag",
      type: "expense",
    },
    201,
  );
  const card = await send<{ id: string }>(
    request,
    user,
    "post",
    "/api/v1/credit-cards",
    {
      name: "Bill card",
      billGenerationDate: day + 1,
      paymentDate: day + 2,
      cardLimit: LIMIT,
      currency: "USD",
    },
    201,
  );
  const account = await send<{ id: string }>(
    request,
    user,
    "post",
    "/api/v1/bank-accounts",
    {
      name: "Checking",
      initialBalance: BALANCE,
      currency: "USD",
    },
    201,
  );
  await send(
    request,
    user,
    "post",
    "/api/v1/transactions",
    {
      name: "Groceries",
      amount: SPEND,
      date: iso(today.getUTCFullYear(), today.getUTCMonth() - 1, day + 1),
      category: CATEGORY,
      creditCardId: card.id,
    },
    201,
  );
  return { user, card, account };
}

const listBills = (r: APIRequestContext, u: ApiUser, cardId?: string) =>
  send<Bill[]>(
    r,
    u,
    "get",
    `/api/v1/invoices${cardId ? `?creditCardId=${cardId}` : ""}`,
  );

async function balances(
  r: APIRequestContext,
  u: ApiUser,
  cardId: string,
  accountId: string,
) {
  const card = await send<{ availableBalance: number }>(
    r,
    u,
    "get",
    `/api/v1/credit-cards/${cardId}`,
  );
  const accounts = await send<{ id: string; currentBalance: number }[]>(
    r,
    u,
    "get",
    "/api/v1/bank-accounts",
  );
  return {
    card: card.availableBalance,
    bank: accounts.find((a) => a.id === accountId)!.currentBalance,
  };
}

const pay = (
  r: APIRequestContext,
  u: ApiUser,
  body: Record<string, unknown>,
  status = 200,
) =>
  send<{ amount: number; invoice: Bill }>(
    r,
    u,
    "post",
    "/api/v1/invoices/pay",
    body,
    status,
  );

async function openBill(r: APIRequestContext, u: ApiUser, cardId: string) {
  const bills = await listBills(r, u, cardId);
  expect(bills).toHaveLength(1);
  return bills[0];
}

test("lists the bill of a card with spend and nothing stored", async ({
  request,
}) => {
  const { user, card } = await setup(request);
  const bill = await openBill(request, user, card.id);
  expect(bill.id).toBeNull();
  expect(bill.totalAmount).toBe(SPEND);
  expect(bill.remainingAmount).toBe(SPEND);
  expect(bill.paidAmount).toBe(0);
  expect(bill.previousBalanceOwed).toBe(0);
  expect(bill.isPaid).toBe(false);
  expect(bill.creditCard).toMatchObject({ name: "Bill card", currency: "USD" });
  expect(bill.billEndDate).toBe(
    `${iso(today.getUTCFullYear(), today.getUTCMonth(), day + 1)}T00:00:00.000Z`,
  );
  expect(bill.paymentDueDate.slice(0, 10)).toBe(
    iso(today.getUTCFullYear(), today.getUTCMonth(), day + 2),
  );
  // Without the filter, the same bill
  expect(await listBills(request, user)).toEqual([bill]);
});

test("the dashboard, notifications and invoice list show the same bill", async ({
  request,
}) => {
  const { user, card } = await setup(request);
  const bill = await openBill(request, user, card.id);
  const dash = await send<{
    invoices: { cardId: string; totalAmount: number }[];
    nextBills: { cardId: string; totalAmount: number }[];
  }>(request, user, "get", "/api/v1/dashboard");
  expect(dash.invoices.map((i) => [i.cardId, i.totalAmount])).toEqual([
    [card.id, bill.totalAmount],
  ]);
  expect(dash.nextBills.map((i) => [i.cardId, i.totalAmount])).toEqual([
    [card.id, bill.totalAmount],
  ]);
  const notes = await send<{
    bills: { creditCardId: string; totalAmount: number }[];
  }>(request, user, "get", "/api/v1/notifications/bills");
  expect(notes.bills.map((b) => [b.creditCardId, b.totalAmount])).toEqual([
    [card.id, bill.totalAmount],
  ]);
});

test("paying in full moves exactly the amount and adds a bank row that reports ignore", async ({
  request,
}) => {
  const { user, card, account } = await setup(request);
  const bill = await openBill(request, user, card.id);
  const before = await balances(request, user, card.id, account.id);

  const res = await pay(request, user, {
    creditCardId: card.id,
    periodEnd: bill.billEndDate,
    bankAccountId: account.id,
  });
  expect(res.amount).toBe(SPEND);
  expect(res.invoice.isPaid).toBe(true);
  expect(res.invoice.remainingAmount).toBe(0);

  const after = await balances(request, user, card.id, account.id);
  expect(after.card).toBeCloseTo(before.card + SPEND, 2);
  expect(after.bank).toBeCloseTo(before.bank - SPEND, 2);

  const rows = await send<
    { name: string; amount: number; category: string; type: string }[]
  >(request, user, "get", `/api/v1/transactions?bankAccountId=${account.id}`);
  const payment = rows.find((r) => r.name === "Bill payment: Bill card");
  expect(payment).toMatchObject({
    amount: SPEND,
    category: "Transfer",
    type: "transfer",
  });

  // The card's purchase counts as spending once; the payment doesn't count again
  const month = today.getUTCMonth() === 0 ? 12 : today.getUTCMonth();
  const year =
    today.getUTCMonth() === 0
      ? today.getUTCFullYear() - 1
      : today.getUTCFullYear();
  const summary = await send<{ totalExpense: number }>(
    request,
    user,
    "get",
    `/api/v1/reports/summary?month=${month}&year=${year}`,
  );
  expect(summary.totalExpense).toBe(SPEND);
  const thisMonth = await send<{ totalExpense: number }>(
    request,
    user,
    "get",
    `/api/v1/reports/summary?month=${today.getUTCMonth() + 1}&year=${today.getUTCFullYear()}`,
  );
  expect(thisMonth.totalExpense).toBe(0);

  // Paid: the payment row can't be deleted on its own, the invoice stays paid
  const del = await request.delete(
    `/api/v1/transactions/${(payment as unknown as { id: string }).id}`,
    { headers: user.authHeaders },
  );
  expect(del.status()).toBe(400);
  expect(await balances(request, user, card.id, account.id)).toEqual(after);

  // A paid bill can't be paid again
  await pay(
    request,
    user,
    {
      creditCardId: card.id,
      periodEnd: bill.billEndDate,
      bankAccountId: account.id,
    },
    400,
  );
});

test("partial payments, then unpay restores both balances exactly", async ({
  request,
}) => {
  const { user, card, account } = await setup(request);
  const bill = await openBill(request, user, card.id);
  const before = await balances(request, user, card.id, account.id);
  const body = {
    creditCardId: card.id,
    periodEnd: bill.billEndDate,
    bankAccountId: account.id,
  };

  const first = await pay(request, user, { ...body, amount: 30 });
  expect(first.invoice).toMatchObject({
    paidAmount: 30,
    remainingAmount: 70,
    isPaid: false,
  });
  const mid = await balances(request, user, card.id, account.id);
  expect(mid.card).toBeCloseTo(before.card + 30, 2);
  expect(mid.bank).toBeCloseTo(before.bank - 30, 2);

  // More than is owed is refused and changes nothing
  await pay(request, user, { ...body, amount: 70.01 }, 400);
  expect(await balances(request, user, card.id, account.id)).toEqual(mid);

  // Unpay a partly paid bill: refunded
  const id = first.invoice.id!;
  await send(
    request,
    user,
    "post",
    `/api/v1/invoices/${id}/unpay`,
    undefined,
    200,
  );
  expect(await balances(request, user, card.id, account.id)).toEqual(before);
  const rows = await send<{ name: string }[]>(
    request,
    user,
    "get",
    `/api/v1/transactions?bankAccountId=${account.id}`,
  );
  expect(rows.filter((r) => r.name.startsWith("Bill payment"))).toHaveLength(0);
  expect(await openBill(request, user, card.id)).toMatchObject({
    paidAmount: 0,
    remainingAmount: SPEND,
  });

  // Pay in two parts, finish it, then unpay everything
  await pay(request, user, { ...body, amount: 40 });
  const done = await pay(request, user, body);
  expect(done.amount).toBe(60);
  expect(done.invoice.isPaid).toBe(true);
  await send(
    request,
    user,
    "post",
    `/api/v1/invoices/${id}/unpay`,
    undefined,
    200,
  );
  expect(await balances(request, user, card.id, account.id)).toEqual(before);
  // Nothing left to undo
  await send(
    request,
    user,
    "post",
    `/api/v1/invoices/${id}/unpay`,
    undefined,
    400,
  );
});

test("deleting a partly paid invoice refunds the partial payment", async ({
  request,
}) => {
  const { user, card, account } = await setup(request);
  const bill = await openBill(request, user, card.id);
  const before = await balances(request, user, card.id, account.id);
  const res = await pay(request, user, {
    creditCardId: card.id,
    periodEnd: bill.billEndDate,
    bankAccountId: account.id,
    amount: 25.5,
  });
  await send(
    request,
    user,
    "delete",
    `/api/v1/invoices/${res.invoice.id}`,
    undefined,
    204,
  );
  expect(await balances(request, user, card.id, account.id)).toEqual(before);
  const rows = await send<{ name: string }[]>(
    request,
    user,
    "get",
    `/api/v1/transactions?bankAccountId=${account.id}`,
  );
  expect(rows.filter((r) => r.name.startsWith("Bill payment"))).toHaveLength(0);
  await send(
    request,
    user,
    "get",
    `/api/v1/invoices/${res.invoice.id}`,
    undefined,
    404,
  );
});

test("parallel payments never pay more than is owed", async ({ request }) => {
  const { user, card, account } = await setup(request);
  const bill = await openBill(request, user, card.id);
  const before = await balances(request, user, card.id, account.id);
  const body = {
    creditCardId: card.id,
    periodEnd: bill.billEndDate,
    bankAccountId: account.id,
  };
  const results = await Promise.all(
    [0, 1, 2, 3].map(() =>
      request.post("/api/v1/invoices/pay", {
        headers: user.authHeaders,
        data: body,
      }),
    ),
  );
  const statuses = results.map((r) => r.status()).sort();
  expect(statuses).toEqual([200, 400, 400, 400]);
  const after = await balances(request, user, card.id, account.id);
  expect(after.bank).toBeCloseTo(before.bank - SPEND, 2);
  expect(after.card).toBeCloseTo(before.card + SPEND, 2);
});

test("bad bodies are 400 and other users' cards, accounts and invoices are 404", async ({
  request,
}) => {
  const { user, card, account } = await setup(request);
  const bill = await openBill(request, user, card.id);
  const ok = {
    creditCardId: card.id,
    periodEnd: bill.billEndDate,
    bankAccountId: account.id,
  };

  for (const bad of [
    {},
    { ...ok, creditCardId: undefined },
    { ...ok, bankAccountId: 5 },
    { ...ok, periodEnd: "tomorrow" },
    { ...ok, periodEnd: "2026-02-30" },
    { ...ok, periodEnd: "2020-01-01" }, // not the end of one of this card's periods
    { ...ok, amount: "abc" },
    { ...ok, amount: 0 },
    { ...ok, amount: -5 },
    { ...ok, amount: 1e13 },
  ]) {
    await pay(request, user, bad as Record<string, unknown>, 400);
  }
  const raw = await request.post("/api/v1/invoices/pay", {
    headers: user.authHeaders,
    data: "not json",
  });
  expect(raw.status()).toBe(400);
  await send(
    request,
    user,
    "get",
    "/api/v1/invoices?creditCardId=",
    undefined,
    400,
  );

  // More than the account holds
  await send(
    request,
    user,
    "post",
    "/api/v1/transactions",
    {
      name: "Rent",
      amount: BALANCE,
      date: iso(today.getUTCFullYear(), today.getUTCMonth(), 1),
      category: CATEGORY,
      bankAccountId: account.id,
    },
    201,
  );
  await pay(request, user, ok, 400);

  const other = await seedApiUser(request, { planState: "premium" });
  await pay(request, other, ok, 404);
  await send(
    request,
    other,
    "get",
    `/api/v1/invoices?creditCardId=${card.id}`,
    undefined,
    404,
  );
});

test("another user's invoice can't be read, unpaid or deleted", async ({
  request,
}) => {
  const { user, card, account } = await setup(request);
  const bill = await openBill(request, user, card.id);
  const res = await pay(request, user, {
    creditCardId: card.id,
    periodEnd: bill.billEndDate,
    bankAccountId: account.id,
    amount: 10,
  });
  const id = res.invoice.id!;
  const other = await seedApiUser(request, { planState: "premium" });
  await send(request, other, "get", `/api/v1/invoices/${id}`, undefined, 404);
  await send(
    request,
    other,
    "post",
    `/api/v1/invoices/${id}/unpay`,
    undefined,
    404,
  );
  await send(
    request,
    other,
    "delete",
    `/api/v1/invoices/${id}`,
    undefined,
    404,
  );
  // PUT is gone
  const put = await request.put(`/api/v1/invoices/${id}`, {
    headers: user.authHeaders,
    data: { totalAmount: 1 },
  });
  expect(put.status()).toBe(405);
  // Still as it was
  expect(await openBill(request, user, card.id)).toMatchObject({
    paidAmount: 10,
  });
});

// ─── QA round 2 regressions ──────────────────────────────────────────────────

const billOf = async (
  r: APIRequestContext,
  u: ApiUser,
  cardId: string,
  billEndDate: string,
) => {
  const bills = await listBills(r, u, cardId);
  return bills.find(
    (b) => b.billEndDate.slice(0, 10) === billEndDate.slice(0, 10),
  );
};

const addPurchase = (
  r: APIRequestContext,
  u: ApiUser,
  cardId: string,
  amount: number,
  date: string,
) =>
  send(
    r,
    u,
    "post",
    "/api/v1/transactions",
    {
      name: `Buy ${amount}`,
      amount,
      date,
      category: CATEGORY,
      creditCardId: cardId,
    },
    201,
  );

// P2-18: the carried balance is read live, so paying bills in any order pays
// each purchase exactly once
test("paying an older bill after a newer one never charges the carried balance twice", async ({
  request,
}) => {
  const { user, card, account } = await setup(request);
  const y = today.getUTCFullYear();
  const m = today.getUTCMonth();
  // A = the setup's bill (100); B = the next period's bill (50)
  await addPurchase(request, user, card.id, 50, iso(y, m, day));
  const endA = iso(y, m, day + 1);
  const endB = iso(y, m + 1, day + 1);
  const payOn = (periodEnd: string, amount?: number) =>
    pay(request, user, {
      creditCardId: card.id,
      periodEnd,
      bankAccountId: account.id,
      amount,
    });

  await payOn(endA, 40);
  await payOn(endB, 10);
  // The 10 settles the oldest debt first
  const a1 = (await billOf(request, user, card.id, endA))!;
  expect(a1.remainingAmount).toBe(50);
  const b1 = (await billOf(request, user, card.id, endB))!;
  expect(b1.totalAmount).toBe(50);
  expect(b1.remainingAmount).toBe(100);

  await payOn(endA); // the remainder of A
  const b2 = (await billOf(request, user, card.id, endB))!;
  // A's debt before B's own payments: 100 less the 90 paid on A itself
  expect(b2.previousBalanceOwed).toBe(10);
  expect(b2.remainingAmount).toBe(50);
  await payOn(endB); // the remainder of B
  const end = await balances(request, user, card.id, account.id);
  expect(end.card).toBe(LIMIT);
  expect(end.bank).toBe(BALANCE - 150);
  expect((await billOf(request, user, card.id, endB))!.isPaid).toBe(true);
});

test("unpaying a bill reopens the bills that carried it", async ({
  request,
}) => {
  const { user, card, account } = await setup(request);
  const y = today.getUTCFullYear();
  const m = today.getUTCMonth();
  await addPurchase(request, user, card.id, 50, iso(y, m, day));
  const endA = iso(y, m, day + 1);
  const endB = iso(y, m + 1, day + 1);
  await pay(request, user, {
    creditCardId: card.id,
    periodEnd: endA,
    bankAccountId: account.id,
    amount: 40,
  });
  await pay(request, user, {
    creditCardId: card.id,
    periodEnd: endB,
    bankAccountId: account.id,
  });
  // B's payment (110) settled A's rest too
  const a = (await billOf(request, user, card.id, endA))!;
  expect(a.isPaid).toBe(true);
  expect((await balances(request, user, card.id, account.id)).card).toBe(LIMIT);

  const bId = (await billOf(request, user, card.id, endB))!.id!;
  await send(request, user, "post", `/api/v1/invoices/${bId}/unpay`);
  const a2 = (await billOf(request, user, card.id, endA))!;
  expect(a2.isPaid).toBe(false);
  expect(a2.remainingAmount).toBe(60);
  const b2 = (await billOf(request, user, card.id, endB))!;
  expect(b2.remainingAmount).toBe(110);
  const bal = await balances(request, user, card.id, account.id);
  expect(bal.card).toBe(LIMIT - 150 + 40);
  expect(bal.bank).toBe(BALANCE - 40);
});

// P2-20: a bill nobody paid is still owed, carried into the next one
test("an overdue never-paid bill is carried into the open bill and paid with it", async ({
  request,
}) => {
  const { user, card, account } = await setup(request);
  const y = today.getUTCFullYear();
  const m = today.getUTCMonth();
  // Two bills before the setup's one (which holds the 100)
  await addPurchase(request, user, card.id, 70, iso(y, m - 2, day + 1));
  const bills = await listBills(request, user, card.id);
  expect(bills).toHaveLength(1);
  expect(bills[0].totalAmount).toBe(SPEND);
  expect(bills[0].previousBalanceOwed).toBe(70);
  expect(bills[0].remainingAmount).toBe(170);

  const dash = await send<{
    invoices: { cardId: string; totalAmount: number }[];
  }>(request, user, "get", "/api/v1/dashboard");
  expect(dash.invoices.find((i) => i.cardId === card.id)?.totalAmount).toBe(
    170,
  );
  const notes = await send<{
    bills: { creditCardId: string; totalAmount: number }[];
  }>(request, user, "get", "/api/v1/notifications/bills");
  expect(notes.bills.find((n) => n.creditCardId === card.id)?.totalAmount).toBe(
    170,
  );

  const res = await pay(request, user, {
    creditCardId: card.id,
    periodEnd: bills[0].billEndDate,
    bankAccountId: account.id,
  });
  expect(res.amount).toBe(170);
  expect(await balances(request, user, card.id, account.id)).toEqual({
    card: LIMIT,
    bank: BALANCE - 170,
  });
});

// P2-19: bill days 29-31 in short months
test("billing periods tile for bill days 28-31 over two years", async () => {
  const { getBillingPeriod, getBillingPeriodByEnd, shiftBillingPeriod } =
    await import("../../lib/services/billing-periods");
  const DAY = 86_400_000;
  for (const g of [28, 29, 30, 31]) {
    for (const p of [g, 5]) {
      const card = { billGenerationDate: g, paymentDate: p };
      for (const startYear of [2027, 2023]) {
        // 2027 and 2028 (leap) / 2023 and 2024 (leap): both kinds of February
        let period = getBillingPeriod(
          card,
          new Date(Date.UTC(startYear, 0, 1)),
        );
        for (let i = 0; i < 24; i++) {
          const next = shiftBillingPeriod(card, period, 1);
          // no gap, no overlap
          expect(period.billEndDate.getTime()).toBe(
            next.billStartDate.getTime(),
          );
          expect(next.windowStart.getTime()).toBe(
            period.billStartDate.getTime(),
          );
          expect(period.billEndDate.getTime()).toBeGreaterThan(
            period.billStartDate.getTime(),
          );
          // the end round-trips to the same period
          const back = getBillingPeriodByEnd(card, period.billEndDate);
          expect(back?.billStartDate.getTime()).toBe(
            period.billStartDate.getTime(),
          );
          // never before the end when the payment day isn't before the bill day
          if (p >= g) {
            expect(period.paymentDueDate.getTime()).toBeGreaterThanOrEqual(
              period.billEndDate.getTime(),
            );
          }
          // every day of the period falls in exactly this period
          for (
            let t = period.billStartDate.getTime();
            t < period.billEndDate.getTime();
            t += DAY
          ) {
            expect(
              getBillingPeriod(card, new Date(t)).billStartDate.getTime(),
            ).toBe(period.billStartDate.getTime());
          }
          period = next;
        }
      }
    }
  }
});

test("a bill-day-31 card's February bill can be paid", async ({ request }) => {
  const user = await seedApiUser(request, { planState: "premium" });
  await send(
    request,
    user,
    "post",
    "/api/v1/categories",
    { name: CATEGORY, color: "#f97316", icon: "tag", type: "expense" },
    201,
  );
  const card = await send<{ id: string }>(
    request,
    user,
    "post",
    "/api/v1/credit-cards",
    {
      name: "Day 31",
      billGenerationDate: 31,
      paymentDate: 31,
      cardLimit: LIMIT,
      currency: "USD",
    },
    201,
  );
  const account = await send<{ id: string }>(
    request,
    user,
    "post",
    "/api/v1/bank-accounts",
    { name: "Checking", initialBalance: BALANCE, currency: "USD" },
    201,
  );
  // Jan 15 is on the bill of the period Jan 31 - Feb 28 (2026 isn't a leap year)
  await addPurchase(request, user, card.id, 100, "2026-01-15");
  // Mar 1 is on the bill of the period Mar 31 - Apr 30, not lost to a Mar 3 overflow
  await addPurchase(request, user, card.id, 30, "2026-03-01");

  const res = await pay(request, user, {
    creditCardId: card.id,
    periodEnd: "2026-02-28",
    bankAccountId: account.id,
  });
  expect(res.amount).toBe(100);
  expect(res.invoice.billStartDate.slice(0, 10)).toBe("2026-01-31");
  expect(res.invoice.billEndDate.slice(0, 10)).toBe("2026-02-28");
  const mar = await pay(request, user, {
    creditCardId: card.id,
    periodEnd: "2026-04-30",
    bankAccountId: account.id,
  });
  expect(mar.amount).toBe(30);
});

// P2-27: a bill payment row outlives its card and stays protected
test("deleting a card keeps its bill payments as protected history", async ({
  request,
}) => {
  const { user, card, account } = await setup(request);
  const bill = await openBill(request, user, card.id);
  await pay(request, user, {
    creditCardId: card.id,
    periodEnd: bill.billEndDate,
    bankAccountId: account.id,
  });

  type Row = {
    id: string;
    name: string;
    paidInvoiceId: string | null;
    isBillPayment: boolean;
  };
  const rowsOf = () =>
    send<Row[]>(
      request,
      user,
      "get",
      `/api/v1/transactions?bankAccountId=${account.id}`,
    );
  const before = (await rowsOf()).find((r) =>
    r.name.startsWith("Bill payment"),
  )!;
  expect(before.isBillPayment).toBe(true);
  expect(before.paidInvoiceId).toEqual(expect.any(String));

  await send(
    request,
    user,
    "delete",
    `/api/v1/credit-cards/${card.id}`,
    undefined,
    200,
  ).catch(() => undefined);
  const gone = await request.get(`/api/v1/credit-cards/${card.id}`, {
    headers: user.authHeaders,
  });
  expect(gone.status()).toBe(404);

  const after = (await rowsOf()).find((r) => r.id === before.id)!;
  expect(after).toBeTruthy();
  expect(after.paidInvoiceId).toBeNull();
  expect(after.isBillPayment).toBe(true);
  const del = await request.delete(`/api/v1/transactions/${before.id}`, {
    headers: user.authHeaders,
  });
  expect(del.status()).toBe(400);
  const put = await request.put(`/api/v1/transactions/${before.id}`, {
    headers: user.authHeaders,
    data: { name: "renamed" },
  });
  expect(put.status()).toBe(400);
  expect(await balances2(request, user, account.id)).toBe(BALANCE - SPEND);
});

async function balances2(r: APIRequestContext, u: ApiUser, accountId: string) {
  const accounts = await send<{ id: string; currentBalance: number }[]>(
    r,
    u,
    "get",
    "/api/v1/bank-accounts",
  );
  return accounts.find((a) => a.id === accountId)!.currentBalance;
}

// ─── QA round 3 regressions ──────────────────────────────────────────────────

const cardUsed = async (r: APIRequestContext, u: ApiUser, cardId: string) => {
  const c = await send<{ availableBalance: number }>(
    r,
    u,
    "get",
    `/api/v1/credit-cards/${cardId}`,
  );
  return LIMIT - c.availableBalance;
};

// The invariant: the newest bill asks for exactly what the card uses, and no
// bill asks for more than that
async function expectBillsMatchCard(
  r: APIRequestContext,
  u: ApiUser,
  cardId: string,
) {
  const used = Math.max(0, await cardUsed(r, u, cardId));
  const bills = await listBills(r, u, cardId);
  for (const b of bills) {
    expect(b.remainingAmount).toBeLessThanOrEqual(used + 0.005);
    expect(b.remainingAmount).toBeGreaterThanOrEqual(0);
  }
  const newest = Math.max(...bills.map((b) => b.remainingAmount));
  expect(newest).toBeCloseTo(used, 2);
}

// P2-29 A: a purchase added after its bill was paid is owed
test("a purchase added after its bill was paid is owed", async ({
  request,
}) => {
  const { user, card, account } = await setup(request);
  const y = today.getUTCFullYear();
  const m = today.getUTCMonth();
  await addPurchase(request, user, card.id, 50, iso(y, m, day));
  for (const end of [iso(y, m, day + 1), iso(y, m + 1, day + 1)]) {
    await pay(request, user, {
      creditCardId: card.id,
      periodEnd: end,
      bankAccountId: account.id,
    });
  }
  expect(await cardUsed(request, user, card.id)).toBe(0);
  await addPurchase(request, user, card.id, 70, iso(y, m, day));
  expect(await cardUsed(request, user, card.id)).toBe(70);
  await expectBillsMatchCard(request, user, card.id);
  const open = (await listBills(request, user, card.id))[0];
  expect(open.isPaid).toBe(false);
  expect(open.remainingAmount).toBe(70);
});

// P2-29 B: removing or moving a purchase after payment leaves nothing phantom
test("deleting or re-dating a paid purchase leaves no phantom debt", async ({
  request,
}) => {
  const { user, card, account } = await setup(request);
  const y = today.getUTCFullYear();
  const m = today.getUTCMonth();
  await addPurchase(request, user, card.id, 50, iso(y, m, day));
  await pay(request, user, {
    creditCardId: card.id,
    periodEnd: iso(y, m, day + 1),
    bankAccountId: account.id,
  });
  // Bill A (100) is paid; B has 50. Delete the paid 100 purchase.
  const rows = await send<{ id: string; amount: number }[]>(
    request,
    user,
    "get",
    `/api/v1/transactions?creditCardId=${card.id}`,
  );
  const paidPurchase = rows.find((r) => r.amount === SPEND)!;
  await send(
    request,
    user,
    "delete",
    `/api/v1/transactions/${paidPurchase.id}`,
    undefined,
    200,
  ).catch(() => undefined);
  // Paid 100, purchases now 50: the card is 50 in credit, nothing is owed
  expect(await cardUsed(request, user, card.id)).toBe(-50);
  const bills = await listBills(request, user, card.id);
  for (const b of bills) expect(b.remainingAmount).toBe(0);
  await expectBillsMatchCard(request, user, card.id);
});

// P2-30: previousBalanceOwed is the debt before the bill's own payments
test("previousBalanceOwed ignores the bill's own payments", async ({
  request,
}) => {
  const { user, card, account } = await setup(request);
  const y = today.getUTCFullYear();
  const m = today.getUTCMonth();
  await addPurchase(request, user, card.id, 40, iso(y, m, day));
  const endB = iso(y, m + 1, day + 1);
  // B (40) carries A (100); pay 30 of the 140
  const res = await pay(request, user, {
    creditCardId: card.id,
    periodEnd: endB,
    bankAccountId: account.id,
    amount: 30,
  });
  const b = res.invoice;
  expect(b.totalAmount).toBe(40);
  expect(b.paidAmount).toBe(30);
  expect(b.previousBalanceOwed).toBe(100);
  expect(b.remainingAmount).toBe(110);
  expect(
    b.totalAmount +
      b.previousBalanceOwed -
      b.creditFromPreviousMonth -
      b.paidAmount,
  ).toBeCloseTo(b.remainingAmount, 2);
});

// P2-33
test("a bill payment of a deleted card says so", async ({ request }) => {
  const { user, card, account } = await setup(request);
  const bill = await openBill(request, user, card.id);
  await pay(request, user, {
    creditCardId: card.id,
    periodEnd: bill.billEndDate,
    bankAccountId: account.id,
  });
  const rows = await send<{ id: string; name: string }[]>(
    request,
    user,
    "get",
    `/api/v1/transactions?bankAccountId=${account.id}`,
  );
  const row = rows.find((r) => r.name.startsWith("Bill payment"))!;
  await request.delete(`/api/v1/credit-cards/${card.id}`, {
    headers: user.authHeaders,
  });
  const del = await request.delete(`/api/v1/transactions/${row.id}`, {
    headers: user.authHeaders,
  });
  expect(del.status()).toBe(400);
  expect(await del.text()).toContain("credit card that has been deleted");
});
