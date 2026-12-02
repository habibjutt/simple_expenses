import { execFileSync, spawn } from "node:child_process";
import { test, expect, type APIRequestContext } from "@playwright/test";
import { seedApiUser, type ApiUser } from "../fixtures/api";

// Creating a transaction follows one set of rules for web and mobile: the
// installment first-cycle rule, whole-number installments from 1 to 60, the
// type taken from the amount's sign, the parent row returned for an
// installment plan, transfers named like web names them, and balances that
// stay exact when requests overlap.

const EXPENSE = "Create Expense";
const INCOME = "Create Income";

type Row = {
  id: string;
  name: string;
  amount: number;
  type: string;
  date: string;
  category: string;
  notes: string | null;
  installments: number;
  installmentNumber: number | null;
  parentTransactionId: string | null;
  creditCardId: string | null;
  bankAccountId: string | null;
  isRecurring: boolean;
  recurringFrequency: string | null;
  nextRecurDate: string | null;
  isRecurringActive: boolean | null;
};

async function setup(request: APIRequestContext) {
  const user = await seedApiUser(request, { planState: "premium" });
  for (const [name, type] of [
    [EXPENSE, "expense"],
    [INCOME, "income"],
  ]) {
    const res = await request.post("/api/v1/categories", {
      headers: user.authHeaders,
      data: { name, color: "#f97316", icon: "tag", type },
    });
    expect(res.status()).toBe(201);
  }
  return user;
}

async function make(
  request: APIRequestContext,
  user: ApiUser,
  path: string,
  data: Record<string, unknown>,
) {
  const res = await request.post(path, { headers: user.authHeaders, data });
  expect(res.status(), await res.text()).toBe(201);
  return (await res.json()) as { id: string };
}

const account = (
  request: APIRequestContext,
  user: ApiUser,
  balance: number,
  name = `Acct ${Math.random()}`,
) =>
  make(request, user, "/api/v1/bank-accounts", {
    name,
    initialBalance: balance,
  });

const card = (
  request: APIRequestContext,
  user: ApiUser,
  limit: number,
  billGenerationDate = 15,
) =>
  make(request, user, "/api/v1/credit-cards", {
    name: `Card ${Math.random()}`,
    billGenerationDate,
    paymentDate: 25,
    cardLimit: limit,
  });

async function balanceOf(
  request: APIRequestContext,
  user: ApiUser,
  kind: "bank-accounts" | "credit-cards",
  id: string,
): Promise<number> {
  const body = await (
    await request.get(`/api/v1/${kind}/${id}`, { headers: user.authHeaders })
  ).json();
  return kind === "bank-accounts" ? body.currentBalance : body.availableBalance;
}

const post = (
  request: APIRequestContext,
  user: ApiUser,
  data: Record<string, unknown>,
) =>
  request.post("/api/v1/transactions", {
    headers: user.authHeaders,
    data: {
      name: "T",
      amount: 10,
      date: "2026-03-10",
      category: EXPENSE,
      ...data,
    },
  });

async function list(
  request: APIRequestContext,
  user: ApiUser,
  query: string,
): Promise<Row[]> {
  const res = await request.get(`/api/v1/transactions?${query}`, {
    headers: user.authHeaders,
  });
  expect(res.status()).toBe(200);
  return res.json();
}

const days = (rows: Row[]) =>
  rows
    .filter((r) => r.installmentNumber)
    .sort((a, b) => a.installmentNumber! - b.installmentNumber!)
    .map((r) => r.date.slice(0, 10));

test.describe("installments", () => {
  test("a purchase on the bill-generation day stays on this month's bill; the day after goes to next month's", async ({
    request,
  }) => {
    const user = await setup(request);
    const c = await card(request, user, 100_000, 15);

    const onDay = await post(request, user, {
      creditCardId: c.id,
      amount: 300,
      date: "2026-03-15",
      installments: 3,
    });
    expect(onDay.status(), await onDay.text()).toBe(201);
    const after = await post(request, user, {
      creditCardId: c.id,
      amount: 300,
      date: "2026-03-16",
      installments: 3,
    });
    expect(after.status()).toBe(201);

    const rows = await list(request, user, `creditCardId=${c.id}`);
    const byParent = (id: string) =>
      rows.filter((r) => r.parentTransactionId === id);
    expect(days(byParent((await onDay.json()).id))).toEqual([
      "2026-03-15",
      "2026-04-15",
      "2026-05-15",
    ]);
    expect(days(byParent((await after.json()).id))).toEqual([
      "2026-04-15",
      "2026-05-15",
      "2026-06-15",
    ]);
  });

  test("a bill day the month is too short for lands on its last day", async ({
    request,
  }) => {
    const user = await setup(request);
    const c = await card(request, user, 100_000, 31);
    const res = await post(request, user, {
      creditCardId: c.id,
      amount: 300,
      date: "2026-01-31",
      installments: 3,
    });
    expect(res.status()).toBe(201);
    const rows = await list(request, user, `creditCardId=${c.id}`);
    expect(days(rows)).toEqual(["2026-01-31", "2026-02-28", "2026-03-31"]);
  });

  test("only whole numbers from 1 to 60 are accepted", async ({ request }) => {
    const user = await setup(request);
    const c = await card(request, user, 100_000);
    const a = await account(request, user, 1000);

    for (const installments of [0, 61, 1.5, -2, "abc", "2.5", true]) {
      const res = await post(request, user, {
        creditCardId: c.id,
        installments,
      });
      expect(res.status(), String(installments)).toBe(400);
    }
    // Nothing was created or charged
    expect(await list(request, user, `creditCardId=${c.id}`)).toEqual([]);
    expect(await balanceOf(request, user, "credit-cards", c.id)).toBe(100_000);

    // The ends of the range, and a number sent as text
    for (const installments of [1, 60, "3"]) {
      const res = await post(request, user, {
        creditCardId: c.id,
        installments,
      });
      expect(res.status(), String(installments)).toBe(201);
    }
    expect(await balanceOf(request, user, "credit-cards", c.id)).toBe(
      100_000 - 30,
    );

    // Installments belong to credit cards
    const onAccount = await post(request, user, {
      bankAccountId: a.id,
      installments: 3,
    });
    expect(onAccount.status()).toBe(400);
    expect(await balanceOf(request, user, "bank-accounts", a.id)).toBe(1000);
  });

  test("an installment plan returns its parent row and charges the card once", async ({
    request,
  }) => {
    const user = await setup(request);
    const c = await card(request, user, 5000);
    const res = await post(request, user, {
      creditCardId: c.id,
      name: "Laptop",
      amount: 1200,
      installments: 4,
    });
    expect(res.status()).toBe(201);
    const parent = (await res.json()) as Row;
    expect(parent).toMatchObject({
      name: "Laptop (4 installments)",
      amount: 1200,
      type: "expense",
      installments: 4,
      installmentNumber: 0,
      creditCardId: c.id,
      parentTransactionId: null,
    });
    expect(parent.id).toEqual(expect.any(String));
    expect(await balanceOf(request, user, "credit-cards", c.id)).toBe(3800);

    // The four installments are the only rows the list shows
    const rows = await list(request, user, `creditCardId=${c.id}`);
    expect(rows).toHaveLength(4);
    expect(rows.every((r) => r.parentTransactionId === parent.id)).toBe(true);

    // A plan that doesn't fit is refused whole
    const tooBig = await post(request, user, {
      creditCardId: c.id,
      amount: 9000,
      installments: 3,
    });
    expect(tooBig.status()).toBe(400);
    expect(await list(request, user, `creditCardId=${c.id}`)).toHaveLength(4);
  });
});

test.describe("type", () => {
  test("follows the sign of the amount, whatever the client sends", async ({
    request,
  }) => {
    const user = await setup(request);
    const a = await account(request, user, 1000);

    const expense = await post(request, user, {
      bankAccountId: a.id,
      amount: 40,
      type: "income",
    });
    expect(expense.status(), await expense.text()).toBe(201);
    expect(await expense.json()).toMatchObject({ type: "expense", amount: 40 });

    const income = await post(request, user, {
      bankAccountId: a.id,
      amount: -25,
      type: "expense",
      category: INCOME,
    });
    expect(income.status(), await income.text()).toBe(201);
    expect(await income.json()).toMatchObject({ type: "income", amount: -25 });

    expect(await balanceOf(request, user, "bank-accounts", a.id)).toBe(985);

    const transfer = await post(request, user, {
      bankAccountId: a.id,
      type: "transfer",
    });
    expect(transfer.status()).toBe(400);
  });
});

test.describe("recurring", () => {
  test("a recurring transaction gets its next date; the end of a month doesn't spill over", async ({
    request,
  }) => {
    const user = await setup(request);
    const a = await account(request, user, 1000);

    const res = await post(request, user, {
      bankAccountId: a.id,
      date: "2026-01-31",
      isRecurring: true,
      recurringFrequency: "monthly",
      recurringEndDate: "2027-01-01",
    });
    expect(res.status(), await res.text()).toBe(201);
    const row = (await res.json()) as Row;
    expect(row).toMatchObject({
      isRecurring: true,
      recurringFrequency: "monthly",
      isRecurringActive: true,
    });
    expect(row.nextRecurDate?.slice(0, 10)).toBe("2026-02-28");

    const weekly = await post(request, user, {
      bankAccountId: a.id,
      date: "2026-03-10",
      isRecurring: true,
      recurringFrequency: "weekly",
    });
    expect((await weekly.json()).nextRecurDate.slice(0, 10)).toBe("2026-03-17");
  });

  test("needs a frequency, and can't also be an installment plan", async ({
    request,
  }) => {
    const user = await setup(request);
    const a = await account(request, user, 1000);
    const c = await card(request, user, 5000);

    const noFrequency = await post(request, user, {
      bankAccountId: a.id,
      isRecurring: true,
    });
    expect(noFrequency.status()).toBe(400);

    const both = await post(request, user, {
      creditCardId: c.id,
      installments: 3,
      isRecurring: true,
      recurringFrequency: "monthly",
    });
    expect(both.status()).toBe(400);

    const badFrequency = await post(request, user, {
      bankAccountId: a.id,
      isRecurring: true,
      recurringFrequency: "hourly",
    });
    expect(badFrequency.status()).toBe(400);
    expect(await balanceOf(request, user, "bank-accounts", a.id)).toBe(1000);
  });
});

test.describe("transfer", () => {
  test("a description names both legs like web does", async ({ request }) => {
    const user = await setup(request);
    const from = await account(request, user, 500, "Savings");
    const to = await account(request, user, 0, "Checking");

    const send = (data: Record<string, unknown>) =>
      request.post("/api/v1/transactions/transfer", {
        headers: user.authHeaders,
        data: {
          fromBankAccountId: from.id,
          toBankAccountId: to.id,
          amount: 50,
          date: "2026-03-10",
          ...data,
        },
      });

    expect((await send({ description: "Rent" })).status()).toBe(200);
    expect((await send({})).status()).toBe(200);
    expect(
      (await send({ description: "Gift", notes: "birthday" })).status(),
    ).toBe(200);
    // Clients from before the description existed sent it as the notes
    expect((await send({ notes: "Old client" })).status()).toBe(200);

    const names = async (id: string) =>
      (await list(request, user, `bankAccountId=${id}`))
        .map((r) => [r.name, r.notes])
        .sort();
    expect(await names(from.id)).toEqual([
      ["Transfer to Checking: Gift", "birthday"],
      ["Transfer to Checking: Old client", "Old client"],
      ["Transfer to Checking: Rent", null],
      ["Transfer to Checking: Transfer", null],
    ]);
    expect(await names(to.id)).toEqual([
      ["Transfer from Savings: Gift", "birthday"],
      ["Transfer from Savings: Old client", "Old client"],
      ["Transfer from Savings: Rent", null],
      ["Transfer from Savings: Transfer", null],
    ]);

    const tooLong = await send({ description: "x".repeat(256) });
    expect(tooLong.status()).toBe(400);
    expect(await balanceOf(request, user, "bank-accounts", from.id)).toBe(300);
    expect(await balanceOf(request, user, "bank-accounts", to.id)).toBe(200);
  });
});

test.describe("list", () => {
  test("a month is the UTC calendar month, and totals by sign leave transfers out", async ({
    request,
  }) => {
    const user = await setup(request);
    const a = await account(request, user, 10_000);
    const b = await account(request, user, 10_000);

    for (const [date, amount, category] of [
      ["2026-02-28", 1, EXPENSE],
      ["2026-03-01", 100, EXPENSE],
      ["2026-03-31", -30, INCOME],
      ["2026-04-01", 7, EXPENSE],
    ] as const) {
      const res = await post(request, user, {
        bankAccountId: a.id,
        date,
        amount,
        category,
      });
      expect(res.status(), date).toBe(201);
    }
    const transfer = await request.post("/api/v1/transactions/transfer", {
      headers: user.authHeaders,
      data: {
        fromBankAccountId: a.id,
        toBankAccountId: b.id,
        amount: 500,
        date: "2026-03-15",
      },
    });
    expect(transfer.status()).toBe(200);

    const march = await list(request, user, "month=3&year=2026");
    expect(march.map((r) => r.date.slice(0, 10)).sort()).toEqual([
      "2026-03-01",
      "2026-03-15",
      "2026-03-15",
      "2026-03-31",
    ]);

    // As the mobile list adds them up
    let income = 0;
    let expense = 0;
    for (const row of march) {
      if (row.category === "Transfer") continue;
      if (row.amount < 0) income += -row.amount;
      else expense += row.amount;
    }
    expect({ income, expense }).toEqual({ income: 30, expense: 100 });

    for (const query of [
      "month=13&year=2026",
      "month=0&year=2026",
      "month=x&year=2026",
    ]) {
      const res = await request.get(`/api/v1/transactions?${query}`, {
        headers: user.authHeaders,
      });
      expect(res.status(), query).toBe(400);
    }
  });
});

test.describe("overlapping requests", () => {
  test("parallel creates keep the balance exact and never overspend", async ({
    request,
  }) => {
    const user = await setup(request);
    const a = await account(request, user, 1000);
    const c = await card(request, user, 1000);

    // 12 x 100 against 1000: exactly ten fit
    const [bank, credit] = await Promise.all([
      Promise.all(
        Array.from({ length: 12 }, () =>
          post(request, user, { bankAccountId: a.id, amount: 100 }),
        ),
      ),
      // Installment plans in parallel: 6 x 200 against 1000, five fit
      Promise.all(
        Array.from({ length: 6 }, () =>
          post(request, user, {
            creditCardId: c.id,
            amount: 200,
            installments: 2,
          }),
        ),
      ),
    ]);
    expect(bank.filter((r) => r.status() === 201)).toHaveLength(10);
    expect(bank.filter((r) => r.status() === 400)).toHaveLength(2);
    expect(credit.filter((r) => r.status() === 201)).toHaveLength(5);
    expect(credit.filter((r) => r.status() === 400)).toHaveLength(1);

    expect(await balanceOf(request, user, "bank-accounts", a.id)).toBe(0);
    expect(await balanceOf(request, user, "credit-cards", c.id)).toBe(0);
    // Every plan has all its rows
    expect(await list(request, user, `creditCardId=${c.id}`)).toHaveLength(10);
  });
});

test.describe("strict input", () => {
  test("amounts are plain numbers or plain decimal strings", async ({
    request,
  }) => {
    const user = await setup(request);
    const a = await account(request, user, 1000);
    for (const amount of ["0x10", "1e3", " 5 ", "Infinity", "", "5,5"]) {
      const res = await post(request, user, { bankAccountId: a.id, amount });
      expect(res.status(), `amount ${JSON.stringify(amount)}`).toBe(400);
    }
    for (const amount of ["5", "-5.25", ".5", 7]) {
      const res = await post(request, user, {
        bankAccountId: a.id,
        amount,
        category: String(amount).startsWith("-") ? INCOME : EXPENSE,
      });
      expect(res.status(), `amount ${JSON.stringify(amount)}`).toBe(201);
    }
  });

  test("month without year (or year without month) is a 400", async ({
    request,
  }) => {
    const user = await setup(request);
    for (const q of [
      "month=3",
      "year=2026",
      "month=3&year=",
      "month=1e1&year=2026",
    ]) {
      const res = await request.get(`/api/v1/transactions?${q}`, {
        headers: user.authHeaders,
      });
      expect(res.status(), q).toBe(400);
    }
    const ok = await request.get("/api/v1/transactions?month=3&year=2026", {
      headers: user.authHeaders,
    });
    expect(ok.status()).toBe(200);
  });

  test("a recurring end date before the start date is a 400", async ({
    request,
  }) => {
    const user = await setup(request);
    const a = await account(request, user, 1000);
    const bad = await post(request, user, {
      bankAccountId: a.id,
      isRecurring: true,
      recurringFrequency: "monthly",
      date: "2026-03-10",
      recurringEndDate: "2026-03-09",
    });
    expect(bad.status()).toBe(400);
    const same = await post(request, user, {
      bankAccountId: a.id,
      isRecurring: true,
      recurringFrequency: "monthly",
      date: "2026-03-10",
      recurringEndDate: "2026-03-10",
    });
    expect(same.status()).toBe(201);
  });
});

test.describe("deleting a card or account takes the user's lock", () => {
  test("a held lock is a 503 and nothing is deleted", async ({ request }) => {
    test.setTimeout(60_000);
    const user = await setup(request);
    const a = await account(request, user, 100);
    const c = await card(request, user, 100);

    // Hold the user's advisory lock (the key withUserPlanLock takes) from psql
    const holder = spawn("docker", [
      "exec",
      "fixpenses-db",
      "psql",
      "-U",
      "postgres",
      "-d",
      "fixpenses",
      "-c",
      `begin; select pg_advisory_xact_lock(hashtextextended('plan-limits:${user.userId}', 0)); select pg_sleep(14); commit;`,
    ]);
    try {
      await new Promise((r) => setTimeout(r, 1500));
      const [delCard, delAcct] = await Promise.all([
        request.delete(`/api/v1/credit-cards/${c.id}`, {
          headers: user.authHeaders,
        }),
        request.delete(`/api/v1/bank-accounts/${a.id}`, {
          headers: user.authHeaders,
        }),
      ]);
      expect(delCard.status()).toBe(503);
      expect(delAcct.status()).toBe(503);
    } finally {
      await new Promise<void>((resolve) => {
        holder.on("exit", () => resolve());
        holder.kill();
        setTimeout(resolve, 500);
      });
      // psql may be killed on the client side only; wait for the lock to go
      execFileSync("docker", [
        "exec",
        "fixpenses-db",
        "psql",
        "-U",
        "postgres",
        "-d",
        "fixpenses",
        "-c",
        `select pg_terminate_backend(pid) from pg_stat_activity where query like '%plan-limits:${user.userId}%' and pid <> pg_backend_pid()`,
      ]);
    }

    // Both survived, and delete works once the lock is free
    expect(
      (
        await request.get(`/api/v1/credit-cards/${c.id}`, {
          headers: user.authHeaders,
        })
      ).status(),
    ).toBe(200);
    expect(
      (
        await request.get(`/api/v1/bank-accounts/${a.id}`, {
          headers: user.authHeaders,
        })
      ).status(),
    ).toBe(200);
    expect(
      (
        await request.delete(`/api/v1/credit-cards/${c.id}`, {
          headers: user.authHeaders,
        })
      ).status(),
    ).toBe(204);
    expect(
      (
        await request.delete(`/api/v1/bank-accounts/${a.id}`, {
          headers: user.authHeaders,
        })
      ).status(),
    ).toBe(204);
  });
});
