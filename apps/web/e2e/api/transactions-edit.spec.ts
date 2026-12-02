import { test, expect, type APIRequestContext } from "@playwright/test";
import { seedApiUser, type ApiUser } from "../fixtures/api";

// Editing and deleting transactions over v1: transfers are read-only, deleting
// one installment deletes the whole plan, and the type has to agree with the
// sign of the amount (expense positive, income negative).
//
// Seeded users have no accounts, so each test creates what it needs. The
// categories have their own names, so they never clash with default ones.

const EXPENSE_CATEGORY = "Edit Test Expense";
const INCOME_CATEGORY = "Edit Test Income";

/** Today (UTC) plus `days`, as the YYYY-MM-DD string the apps send. */
function day(days = 0): string {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

interface Account {
  id: string;
  name: string;
  currency: string;
}

interface Card {
  id: string;
  name: string;
  currency: string;
}

interface Transaction {
  id: string;
  amount: number;
  date: string;
  type: string;
  notes: string | null;
  bankAccountId: string | null;
  creditCardId: string | null;
  bankAccount: { name: string; currency: string } | null;
  creditCard: { name: string; currency: string } | null;
}

async function createCategories(request: APIRequestContext, user: ApiUser) {
  for (const [name, type] of [
    [EXPENSE_CATEGORY, "expense"],
    [INCOME_CATEGORY, "income"],
  ]) {
    const res = await request.post("/api/v1/categories", {
      headers: user.authHeaders,
      data: { name, color: "#f97316", icon: "tag", type },
    });
    expect(res.status()).toBe(201);
  }
}

async function createAccount(
  request: APIRequestContext,
  user: ApiUser,
  initialBalance: number,
  name = "Checking",
  currency?: string,
): Promise<Account> {
  const res = await request.post("/api/v1/bank-accounts", {
    headers: user.authHeaders,
    data: { name, initialBalance, currency },
  });
  expect(res.status()).toBe(201);
  return res.json();
}

async function createCard(
  request: APIRequestContext,
  user: ApiUser,
  cardLimit: number,
  name = "Visa",
  currency?: string,
): Promise<Card> {
  const res = await request.post("/api/v1/credit-cards", {
    headers: user.authHeaders,
    data: { name, billGenerationDate: 1, paymentDate: 10, cardLimit, currency },
  });
  expect(res.status()).toBe(201);
  return res.json();
}

async function accountBalance(
  request: APIRequestContext,
  user: ApiUser,
  account: Account,
): Promise<number> {
  const res = await request.get(`/api/v1/bank-accounts/${account.id}`, {
    headers: user.authHeaders,
  });
  return (await res.json()).currentBalance;
}

async function cardAvailable(
  request: APIRequestContext,
  user: ApiUser,
  card: Card,
): Promise<number> {
  const res = await request.get(`/api/v1/credit-cards/${card.id}`, {
    headers: user.authHeaders,
  });
  return (await res.json()).availableBalance;
}

/** What GET /api/v1/transactions returns for `query`; installment parents are left out. */
async function listTransactions(
  request: APIRequestContext,
  user: ApiUser,
  query = "",
): Promise<Transaction[]> {
  const res = await request.get(`/api/v1/transactions?${query}`, {
    headers: user.authHeaders,
  });
  expect(res.status()).toBe(200);
  return res.json();
}

/** Posts a transaction and returns the created row (for a plan, `{ id }` of its parent). */
async function addTransaction(
  request: APIRequestContext,
  user: ApiUser,
  target: { bankAccountId: string } | { creditCardId: string },
  overrides: Record<string, unknown> = {},
) {
  const res = await request.post("/api/v1/transactions", {
    headers: user.authHeaders,
    data: {
      name: "Groceries",
      amount: 100,
      date: day(),
      category: EXPENSE_CATEGORY,
      ...target,
      ...overrides,
    },
  });
  expect(res.status(), await res.text()).toBe(201);
  return res.json();
}

function putTransaction(
  request: APIRequestContext,
  user: ApiUser,
  id: string,
  data: Record<string, unknown>,
) {
  return request.put(`/api/v1/transactions/${id}`, {
    headers: user.authHeaders,
    data,
  });
}

function deleteTransaction(
  request: APIRequestContext,
  user: ApiUser,
  id: string,
) {
  return request.delete(`/api/v1/transactions/${id}`, {
    headers: user.authHeaders,
  });
}

test.describe("transfers", () => {
  test("neither leg of a transfer can be edited", async ({ request }) => {
    const user = await seedApiUser(request);
    const from = await createAccount(request, user, 1000, "From");
    const to = await createAccount(request, user, 0, "To");

    const transfer = await request.post("/api/v1/transactions/transfer", {
      headers: user.authHeaders,
      data: {
        fromBankAccountId: from.id,
        toBankAccountId: to.id,
        amount: 300,
        date: day(),
      },
    });
    expect(transfer.status()).toBe(200);

    for (const account of [from, to]) {
      const [leg] = await listTransactions(
        request,
        user,
        `bankAccountId=${account.id}`,
      );
      expect(leg.type).toBe("transfer");

      // Whichever field the body carries, the leg is refused
      for (const body of [{ amount: 50 }, { notes: "x" }, { name: "x" }]) {
        const res = await putTransaction(request, user, leg.id, body);
        expect(res.status()).toBe(400);
        expect(await res.json()).toEqual({
          error: "Transfers cannot be edited",
        });
      }
    }

    // Nothing moved after the transfer itself
    expect(await accountBalance(request, user, from)).toBe(700);
    expect(await accountBalance(request, user, to)).toBe(300);
  });
});

test.describe("deleting", () => {
  test("a plain transaction gives its amount back to the account", async ({
    request,
  }) => {
    const user = await seedApiUser(request);
    await createCategories(request, user);
    const account = await createAccount(request, user, 1000);

    const created = await addTransaction(request, user, {
      bankAccountId: account.id,
    });
    expect(await accountBalance(request, user, account)).toBe(900);

    expect((await deleteTransaction(request, user, created.id)).status()).toBe(
      204,
    );
    expect(await accountBalance(request, user, account)).toBe(1000);
    expect(await listTransactions(request, user)).toHaveLength(0);

    // Gone: a second delete finds nothing and refunds nothing
    expect((await deleteTransaction(request, user, created.id)).status()).toBe(
      404,
    );
    expect(await accountBalance(request, user, account)).toBe(1000);
  });

  test("deleting one installment deletes the plan and restores the card", async ({
    request,
  }) => {
    const user = await seedApiUser(request);
    await createCategories(request, user);
    const card = await createCard(request, user, 5000);

    const plan = await addTransaction(
      request,
      user,
      { creditCardId: card.id },
      { name: "Laptop", amount: 1200, installments: 12 },
    );
    expect(await cardAvailable(request, user, card)).toBe(3800);
    const installments = await listTransactions(request, user);
    expect(installments).toHaveLength(12);

    // Any installment will do, not just the first or the last
    const res = await deleteTransaction(request, user, installments[5].id);
    expect(res.status()).toBe(204);

    expect(await listTransactions(request, user)).toHaveLength(0);
    expect(await cardAvailable(request, user, card)).toBe(5000);
    // The parent went with them: a parent that was left would answer 400 here
    const parent = await putTransaction(request, user, plan.id, { name: "x" });
    expect(parent.status()).toBe(404);
  });

  test("deleting the parent of a plan deletes it the same way", async ({
    request,
  }) => {
    const user = await seedApiUser(request);
    await createCategories(request, user);
    const card = await createCard(request, user, 5000);

    const plan = await addTransaction(
      request,
      user,
      { creditCardId: card.id },
      { name: "Phone", amount: 600, installments: 3 },
    );
    expect(await cardAvailable(request, user, card)).toBe(4400);

    expect((await deleteTransaction(request, user, plan.id)).status()).toBe(
      204,
    );
    expect(await listTransactions(request, user)).toHaveLength(0);
    expect(await cardAvailable(request, user, card)).toBe(5000);
  });

  test("parallel deletes of one plan refund it once", async ({ request }) => {
    const user = await seedApiUser(request);
    await createCategories(request, user);
    const card = await createCard(request, user, 5000);

    await addTransaction(
      request,
      user,
      { creditCardId: card.id },
      { name: "Sofa", amount: 1200, installments: 12 },
    );
    expect(await cardAvailable(request, user, card)).toBe(3800);
    const installments = await listTransactions(request, user);

    const responses = await Promise.all(
      installments
        .slice(0, 4)
        .map((installment) => deleteTransaction(request, user, installment.id)),
    );
    expect(responses.map((res) => res.status()).sort()).toEqual([
      204, 404, 404, 404,
    ]);

    expect(await listTransactions(request, user)).toHaveLength(0);
    expect(await cardAvailable(request, user, card)).toBe(5000);
  });

  test("another user's plan can be neither edited nor deleted", async ({
    request,
  }) => {
    const owner = await seedApiUser(request);
    const other = await seedApiUser(request);
    await createCategories(request, owner);
    const card = await createCard(request, owner, 5000);
    await addTransaction(
      request,
      owner,
      { creditCardId: card.id },
      { name: "Laptop", amount: 1200, installments: 12 },
    );
    const [installment] = await listTransactions(request, owner);

    expect(
      (await deleteTransaction(request, other, installment.id)).status(),
    ).toBe(404);
    expect(
      (
        await putTransaction(request, other, installment.id, { name: "x" })
      ).status(),
    ).toBe(404);

    expect(await listTransactions(request, owner)).toHaveLength(12);
    expect(await cardAvailable(request, owner, card)).toBe(3800);
  });
});

test.describe("type and amount", () => {
  test("a type that disagrees with the sign of the amount is refused", async ({
    request,
  }) => {
    const user = await seedApiUser(request);
    await createCategories(request, user);
    const account = await createAccount(request, user, 1000);
    const expense = await addTransaction(request, user, {
      bankAccountId: account.id,
    });
    expect(expense.type).toBe("expense");
    expect(await accountBalance(request, user, account)).toBe(900);

    const incomeError = "An income amount must be negative";
    const expenseError = "An expense amount must be positive";
    const typeError = "type must be expense or income";
    for (const [body, error] of [
      // The stored amount, +100, is an expense
      [{ type: "income" }, incomeError],
      [{ type: "income", amount: 50 }, incomeError],
      [{ type: "expense", amount: -50 }, expenseError],
      // Editing can't turn a transaction into a transfer
      [{ type: "transfer", amount: 50 }, typeError],
      [{ type: "refund" }, typeError],
    ] as const) {
      const res = await putTransaction(request, user, expense.id, body);
      expect(res.status(), JSON.stringify(body)).toBe(400);
      expect(await res.json()).toEqual({ error });
    }

    // None of the refused edits changed anything
    const [row] = await listTransactions(request, user);
    expect(row).toMatchObject({ amount: 100, type: "expense" });
    expect(await accountBalance(request, user, account)).toBe(900);
  });

  test("switching between expense and income moves the balance by the difference", async ({
    request,
  }) => {
    const user = await seedApiUser(request);
    await createCategories(request, user);
    const account = await createAccount(request, user, 1000);
    const created = await addTransaction(request, user, {
      bankAccountId: account.id,
    });

    // +100 -> -50: the balance goes from 900 to 900 + 150
    let res = await putTransaction(request, user, created.id, {
      type: "income",
      amount: -50,
      category: INCOME_CATEGORY,
    });
    expect(res.status()).toBe(200);
    expect(await res.json()).toMatchObject({ type: "income", amount: -50 });
    expect(await accountBalance(request, user, account)).toBe(1050);

    // The type follows the sign when only the amount changes
    res = await putTransaction(request, user, created.id, {
      amount: 70,
      category: EXPENSE_CATEGORY,
    });
    expect(res.status()).toBe(200);
    expect(await res.json()).toMatchObject({ type: "expense", amount: 70 });
    expect(await accountBalance(request, user, account)).toBe(930);

    // A type on its own is accepted when it agrees with the stored amount
    res = await putTransaction(request, user, created.id, { type: "expense" });
    expect(res.status()).toBe(200);
    expect(await accountBalance(request, user, account)).toBe(930);
  });

  test("saving the edit screen's payload unchanged leaves the balance alone", async ({
    request,
  }) => {
    const user = await seedApiUser(request);
    await createCategories(request, user);
    const account = await createAccount(request, user, 1000);
    const created = await addTransaction(request, user, {
      bankAccountId: account.id,
    });
    const [before] = await listTransactions(request, user);

    // What edit-transaction.tsx sends for a row it was just opened on
    const res = await putTransaction(request, user, created.id, {
      name: "Groceries",
      amount: 100,
      date: day(),
      category: EXPENSE_CATEGORY,
      type: "expense",
      notes: "",
    });
    expect(res.status()).toBe(200);

    const [after] = await listTransactions(request, user);
    expect(after).toMatchObject({
      name: "Groceries",
      amount: 100,
      date: before.date,
      type: "expense",
      notes: null,
    });
    expect(await accountBalance(request, user, account)).toBe(900);
  });

  test("the date can be moved into the future", async ({ request }) => {
    const user = await seedApiUser(request);
    await createCategories(request, user);
    const account = await createAccount(request, user, 1000);
    const created = await addTransaction(request, user, {
      bankAccountId: account.id,
    });

    const res = await putTransaction(request, user, created.id, {
      date: day(45),
    });
    expect(res.status()).toBe(200);
    expect((await res.json()).date).toMatch(new RegExp(`^${day(45)}T00:00`));
  });
});

test.describe("notes", () => {
  test("an empty string clears the notes, leaving them out keeps them", async ({
    request,
  }) => {
    const user = await seedApiUser(request);
    await createCategories(request, user);
    const account = await createAccount(request, user, 1000);
    const created = await addTransaction(
      request,
      user,
      { bankAccountId: account.id },
      { notes: "Remember the receipt" },
    );
    expect(created.notes).toBe("Remember the receipt");

    let res = await putTransaction(request, user, created.id, { name: "Shop" });
    expect(res.status()).toBe(200);
    expect((await res.json()).notes).toBe("Remember the receipt");

    res = await putTransaction(request, user, created.id, { notes: "" });
    expect(res.status()).toBe(200);
    expect((await res.json()).notes).toBeNull();
    expect((await listTransactions(request, user))[0].notes).toBeNull();

    // Notes that are only whitespace count as empty too
    res = await putTransaction(request, user, created.id, { notes: "again" });
    expect((await res.json()).notes).toBe("again");
    res = await putTransaction(request, user, created.id, { notes: "   " });
    expect(res.status()).toBe(200);
    expect((await res.json()).notes).toBeNull();
  });
});

test.describe("listing", () => {
  test("each transaction carries the name and currency of its account", async ({
    request,
  }) => {
    const user = await seedApiUser(request);
    await createCategories(request, user);
    // Different currencies, so a row can't get its currency from anywhere but
    // its own account
    const account = await createAccount(request, user, 1000, "Savings", "EUR");
    const card = await createCard(request, user, 2000, "Travel Card", "USD");
    expect([account.currency, card.currency]).toEqual(["EUR", "USD"]);
    await addTransaction(request, user, { bankAccountId: account.id });
    await addTransaction(request, user, { creditCardId: card.id });

    const rows = await listTransactions(request, user);
    expect(rows).toHaveLength(2);

    const onAccount = rows.find((row) => row.bankAccountId === account.id);
    expect(onAccount?.bankAccount).toEqual({
      name: "Savings",
      currency: "EUR",
    });
    expect(onAccount?.creditCard).toBeNull();

    const onCard = rows.find((row) => row.creditCardId === card.id);
    expect(onCard?.creditCard).toEqual({
      name: "Travel Card",
      currency: "USD",
    });
    expect(onCard?.bankAccount).toBeNull();

    // The filtered lists select the same fields
    const [filteredOnCard] = await listTransactions(
      request,
      user,
      `creditCardId=${card.id}`,
    );
    expect(filteredOnCard.creditCard).toEqual(onCard?.creditCard);
    const [filteredOnAccount] = await listTransactions(
      request,
      user,
      `bankAccountId=${account.id}`,
    );
    expect(filteredOnAccount.bankAccount).toEqual(onAccount?.bankAccount);
  });
});

test.describe("installment plans", () => {
  test("no row of a plan can change its amount, but the other fields can", async ({
    request,
  }) => {
    const user = await seedApiUser(request);
    await createCategories(request, user);
    const card = await createCard(request, user, 5000);
    const plan = await addTransaction(
      request,
      user,
      { creditCardId: card.id },
      { name: "Laptop", amount: 1200, installments: 12 },
    );
    const [child] = await listTransactions(request, user);

    // The amount: refused, and nothing moves
    let res = await putTransaction(request, user, child.id, { amount: 500 });
    expect(res.status()).toBe(400);
    expect((await res.json()).error).toMatch(/amount of an installment/i);
    res = await putTransaction(request, user, plan.id, { amount: 500 });
    expect(res.status()).toBe(400);
    expect(await cardAvailable(request, user, card)).toBe(3800);

    // Sending the amount it already has is not a change
    res = await putTransaction(request, user, child.id, {
      name: "Laptop (renamed)",
      amount: child.amount,
      notes: "cash back later",
      category: INCOME_CATEGORY,
    });
    expect(res.status(), await res.text()).toBe(200);
    expect(await res.json()).toMatchObject({
      name: "Laptop (renamed)",
      notes: "cash back later",
      amount: child.amount,
    });

    // Deleting the plan still gives the full 1200 back
    expect((await deleteTransaction(request, user, child.id)).status()).toBe(
      204,
    );
    expect(await cardAvailable(request, user, card)).toBe(5000);
  });
});

test.describe("PUT validation", () => {
  test("bodies that are not objects are 400, not 500", async ({ request }) => {
    const user = await seedApiUser(request);
    await createCategories(request, user);
    const account = await createAccount(request, user, 1000);
    const { id } = await addTransaction(request, user, {
      bankAccountId: account.id,
    });

    for (const raw of ["null", "[]", "[1]", "5", '"text"', "true", "{oops"]) {
      const res = await request.put(`/api/v1/transactions/${id}`, {
        headers: { ...user.authHeaders, "content-type": "application/json" },
        data: raw,
      });
      expect(res.status(), raw).toBe(400);
    }
    expect(await accountBalance(request, user, account)).toBe(900);
  });

  test("names, notes, dates and categories are checked like web checks them", async ({
    request,
  }) => {
    const user = await seedApiUser(request);
    await createCategories(request, user);
    const account = await createAccount(request, user, 1000);
    const { id } = await addTransaction(request, user, {
      bankAccountId: account.id,
    });

    for (const body of [
      { name: "" },
      { name: "   " },
      { name: "<b></b>" },
      { name: null },
      { name: 5 },
      { name: "x".repeat(256) },
      { notes: "x".repeat(501) },
      { notes: 5 },
      { date: "2026-02-30" },
      { date: "2026-13-01" },
      { date: "not a date" },
      { date: 20260101 },
      { date: null },
      { category: "" },
      { category: "No Such Category" },
      { amount: 0 },
      { amount: "abc" },
      { amount: null },
    ]) {
      const res = await putTransaction(request, user, id, body);
      expect(res.status(), JSON.stringify(body)).toBe(400);
    }

    // The limits themselves are fine, and tags are stripped
    const res = await putTransaction(request, user, id, {
      name: "x".repeat(255),
      notes: "y".repeat(500),
    });
    expect(res.status()).toBe(200);
    // More than a year ahead is refused
    const tooFar = await putTransaction(request, user, id, {
      date: "2099-01-01",
    });
    expect(tooFar.status()).toBe(400);
    const tagged = await putTransaction(request, user, id, {
      name: "<i>Shop</i>",
      date: day(10),
    });
    expect(await tagged.json()).toMatchObject({ name: "Shop" });
  });
});

test.describe("the Transfer category", () => {
  test("POST and PUT refuse it, the transfer route still uses it", async ({
    request,
  }) => {
    const user = await seedApiUser(request);
    await createCategories(request, user);
    const account = await createAccount(request, user, 1000);
    const other = await createAccount(request, user, 0, "Other");

    const post = await request.post("/api/v1/transactions", {
      headers: user.authHeaders,
      data: {
        name: "Sneaky",
        amount: 10,
        date: day(),
        category: "Transfer",
        bankAccountId: account.id,
      },
    });
    expect(post.status()).toBe(400);
    expect((await post.json()).error).toMatch(/Transfer/);

    const { id } = await addTransaction(request, user, {
      bankAccountId: account.id,
    });
    const put = await putTransaction(request, user, id, {
      category: "Transfer",
    });
    expect(put.status()).toBe(400);
    expect((await put.json()).error).toMatch(/Transfer/);

    // type "transfer" can't be forged on POST either
    const forged = await request.post("/api/v1/transactions", {
      headers: user.authHeaders,
      data: {
        name: "Forged",
        amount: 10,
        date: day(),
        category: EXPENSE_CATEGORY,
        type: "transfer",
        bankAccountId: account.id,
      },
    });
    expect(forged.status()).toBe(400);
    expect(await accountBalance(request, user, account)).toBe(900);

    const transfer = await request.post("/api/v1/transactions/transfer", {
      headers: user.authHeaders,
      data: {
        fromBankAccountId: account.id,
        toBankAccountId: other.id,
        amount: 100,
        date: day(),
      },
    });
    expect(transfer.status()).toBe(200);
  });
});
