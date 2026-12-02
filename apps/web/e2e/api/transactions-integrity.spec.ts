import { test, expect, type APIRequestContext } from "@playwright/test";
import { seedApiUser, type ApiUser } from "../fixtures/api";

// Balances stay right when requests overlap, amounts that aren't numbers are
// refused everywhere, and a card transaction follows the same rules when it is
// edited as when it is created. Each test makes its own accounts; the
// categories have their own names.

const EXPENSE = "Integrity Expense";
const INCOME = "Integrity Income";

function day(): string {
  return new Date().toISOString().slice(0, 10);
}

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

const account = (request: APIRequestContext, user: ApiUser, balance: number) =>
  make(request, user, "/api/v1/bank-accounts", {
    name: `Acct ${Math.random()}`,
    initialBalance: balance,
  });

const card = (request: APIRequestContext, user: ApiUser, limit: number) =>
  make(request, user, "/api/v1/credit-cards", {
    name: `Card ${Math.random()}`,
    billGenerationDate: 1,
    paymentDate: 10,
    cardLimit: limit,
  });

async function balanceOf(
  request: APIRequestContext,
  user: ApiUser,
  kind: "bank-accounts" | "credit-cards",
  id: string,
): Promise<number> {
  const res = await request.get(`/api/v1/${kind}/${id}`, {
    headers: user.authHeaders,
  });
  const body = await res.json();
  return kind === "bank-accounts" ? body.currentBalance : body.availableBalance;
}

const post = (
  request: APIRequestContext,
  user: ApiUser,
  target: Record<string, string>,
  amount: unknown,
  extra: Record<string, unknown> = {},
) =>
  request.post("/api/v1/transactions", {
    headers: user.authHeaders,
    data: {
      name: "T",
      amount,
      date: day(),
      category: EXPENSE,
      ...target,
      ...extra,
    },
  });

const put = (
  request: APIRequestContext,
  user: ApiUser,
  id: string,
  data: unknown,
) =>
  request.put(`/api/v1/transactions/${id}`, {
    headers: user.authHeaders,
    data,
  });

const del = (request: APIRequestContext, user: ApiUser, id: string) =>
  request.delete(`/api/v1/transactions/${id}`, { headers: user.authHeaders });

test.describe("overlapping requests", () => {
  test("identical parallel PUTs move the balance once", async ({ request }) => {
    const user = await setup(request);
    const acct = await account(request, user, 1000);
    const created = await (
      await post(request, user, { bankAccountId: acct.id }, 100)
    ).json();
    expect(await balanceOf(request, user, "bank-accounts", acct.id)).toBe(900);

    const responses = await Promise.all(
      Array.from({ length: 6 }, () =>
        put(request, user, created.id, { amount: 200 }),
      ),
    );
    expect(responses.every((res) => res.status() === 200)).toBe(true);
    expect(await balanceOf(request, user, "bank-accounts", acct.id)).toBe(800);
  });

  test("a PUT racing a DELETE leaves the account whole", async ({
    request,
  }) => {
    const user = await setup(request);
    const acct = await account(request, user, 1000);
    for (let round = 0; round < 3; round++) {
      const created = await (
        await post(request, user, { bankAccountId: acct.id }, 100)
      ).json();
      const responses = await Promise.all([
        put(request, user, created.id, { amount: 300 }),
        del(request, user, created.id),
        put(request, user, created.id, { amount: 300 }),
      ]);
      for (const res of responses)
        expect([200, 204, 404]).toContain(res.status());
      // Whatever order they ran in, the transaction is gone and refunded
      expect(
        (await put(request, user, created.id, { name: "x" })).status(),
      ).toBe(404);
      expect(await balanceOf(request, user, "bank-accounts", acct.id)).toBe(
        1000,
      );
    }
  });

  test("POST in parallel with PUT, DELETE and a transfer: no drift", async ({
    request,
  }) => {
    const user = await setup(request);
    const a = await account(request, user, 10_000);
    const b = await account(request, user, 10_000);
    const target = { bankAccountId: a.id };
    const mk = async () =>
      (await (await post(request, user, target, 10)).json()).id as string;
    const toEdit = await mk();
    const toDelete = await mk();

    const results = await Promise.all([
      post(request, user, target, 25),
      put(request, user, toEdit, { amount: 90 }),
      post(request, user, target, 35),
      del(request, user, toDelete),
      request.post("/api/v1/transactions/transfer", {
        headers: user.authHeaders,
        data: {
          fromBankAccountId: a.id,
          toBankAccountId: b.id,
          amount: 500,
          date: day(),
        },
      }),
      post(request, user, target, 5),
      put(request, user, toEdit, { amount: 90 }),
    ]);
    for (const res of results) expect(res.status()).toBeLessThan(300);

    // Balance == initial - sum of the amounts of the rows that are left
    for (const acct of [a, b]) {
      const rows = await (
        await request.get(`/api/v1/transactions?bankAccountId=${acct.id}`, {
          headers: user.authHeaders,
        })
      ).json();
      const sum = rows.reduce(
        (total: number, row: { amount: number }) => total + row.amount,
        0,
      );
      expect(await balanceOf(request, user, "bank-accounts", acct.id)).toBe(
        10_000 - sum,
      );
    }
    expect(await balanceOf(request, user, "bank-accounts", a.id)).toBe(
      10_000 - (90 + 25 + 35 + 5 + 500),
    );
  });
});

test.describe("amounts that are not finite", () => {
  test("POST, PUT and transfer refuse them and change nothing", async ({
    request,
  }) => {
    const user = await setup(request);
    const a = await account(request, user, 1000);
    const b = await account(request, user, 0);
    const created = await (
      await post(request, user, { bankAccountId: a.id }, 100)
    ).json();

    // 1e999 is Infinity once parsed; the others never were numbers
    const bad = [
      "1e999",
      "-1e999",
      '"Infinity"',
      '"-Infinity"',
      '"NaN"',
      "1e13",
      "null",
      '""',
      "true",
    ];
    for (const raw of bad) {
      const json = (field: string) =>
        `{"${field}":${raw},"name":"T","date":"${day()}","category":"${EXPENSE}","bankAccountId":"${a.id}"}`;
      const send = (method: "post" | "put", url: string, data: string) =>
        request[method](url, {
          headers: { ...user.authHeaders, "content-type": "application/json" },
          data,
        });

      expect(
        (await send("post", "/api/v1/transactions", json("amount"))).status(),
        `POST ${raw}`,
      ).toBe(400);
      expect(
        (
          await send(
            "put",
            `/api/v1/transactions/${created.id}`,
            `{"amount":${raw}}`,
          )
        ).status(),
        `PUT ${raw}`,
      ).toBe(400);
      expect(
        (
          await send(
            "post",
            "/api/v1/transactions/transfer",
            `{"fromBankAccountId":"${a.id}","toBankAccountId":"${b.id}","amount":${raw},"date":"${day()}"}`,
          )
        ).status(),
        `transfer ${raw}`,
      ).toBe(400);
    }

    expect(await balanceOf(request, user, "bank-accounts", a.id)).toBe(900);
    expect(await balanceOf(request, user, "bank-accounts", b.id)).toBe(0);
    // The edit that would have stored Infinity left the row alone
    const list = await (
      await request.get("/api/v1/transactions", { headers: user.authHeaders })
    ).json();
    expect(list).toHaveLength(1);
    expect(list[0].amount).toBe(100);

    // 1e12 is within the cap: it is refused for the balance, not the size
    const res = await put(request, user, created.id, { amount: 1e12 });
    expect(res.status()).toBe(400);
    expect((await res.json()).error).toMatch(/Insufficient funds/);
  });
});

test.describe("card and account rules on edit", () => {
  test("an expense can't take the card below 0, cashback can't take it over the limit", async ({
    request,
  }) => {
    const user = await setup(request);
    const c = await card(request, user, 1000);
    const target = { creditCardId: c.id };
    // 500 spent elsewhere, then the transaction under test: 400 left
    await post(request, user, target, 500);
    const tx = await (await post(request, user, target, 100)).json();
    expect(await balanceOf(request, user, "credit-cards", c.id)).toBe(400);

    // Too much
    let res = await put(request, user, tx.id, { amount: 600 });
    expect(res.status()).toBe(400);
    expect((await res.json()).error).toMatch(/Insufficient credit limit/);

    // Cashback is allowed when there is room for it...
    res = await put(request, user, tx.id, { amount: -100, category: INCOME });
    expect(res.status(), await res.text()).toBe(200);
    expect(await res.json()).toMatchObject({ type: "income", amount: -100 });
    expect(await balanceOf(request, user, "credit-cards", c.id)).toBe(600);

    // ...and refused when it would take the card above its limit
    res = await put(request, user, tx.id, { amount: -600, category: INCOME });
    expect(res.status()).toBe(400);
    expect((await res.json()).error).toMatch(/exceed card limit/);
    expect(await balanceOf(request, user, "credit-cards", c.id)).toBe(600);

    // Same rule on create
    res = await post(request, user, target, -600, { category: INCOME });
    expect(res.status()).toBe(400);
    res = await post(request, user, target, -300, { category: INCOME });
    expect(res.status()).toBe(201);
    expect(await balanceOf(request, user, "credit-cards", c.id)).toBe(900);
  });

  test("a bank expense can't take the balance below 0", async ({ request }) => {
    const user = await setup(request);
    const a = await account(request, user, 1000);
    const tx = await (
      await post(request, user, { bankAccountId: a.id }, 100)
    ).json();

    const res = await put(request, user, tx.id, { amount: 2000 });
    expect(res.status()).toBe(400);
    expect((await res.json()).error).toMatch(/Insufficient funds/);
    expect(await balanceOf(request, user, "bank-accounts", a.id)).toBe(900);

    expect((await put(request, user, tx.id, { amount: 1000 })).status()).toBe(
      200,
    );
    expect(await balanceOf(request, user, "bank-accounts", a.id)).toBe(0);
  });
});
