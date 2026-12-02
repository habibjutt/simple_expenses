import {
  test,
  expect,
  type APIRequestContext,
  type APIResponse,
} from "@playwright/test";
import { seedApiUser, type ApiUser } from "../fixtures/api";

// Creating, editing and deleting cards and bank accounts through v1, which is
// what the mobile forms call. The Free plan's limits (1 card, 1 account) are
// covered for transactions and parallel requests in plan-limits.spec.ts; here
// they are checked for the response shape and for the order of the checks.

const CARD = {
  name: "Visa",
  billGenerationDate: 5,
  paymentDate: 25,
  cardLimit: 5000,
  currency: "USD",
};
const ACCOUNT = { name: "Checking", initialBalance: 1000, currency: "EUR" };

async function create(
  request: APIRequestContext,
  user: ApiUser,
  path: string,
  data: Record<string, unknown>,
) {
  const res = await request.post(path, { headers: user.authHeaders, data });
  expect(res.status(), `${path}: ${await res.text()}`).toBe(201);
  return res.json();
}

async function get(request: APIRequestContext, user: ApiUser, path: string) {
  const res = await request.get(path, { headers: user.authHeaders });
  expect(res.status(), `${path}: ${await res.text()}`).toBe(200);
  return res.json();
}

function put(
  request: APIRequestContext,
  user: ApiUser,
  path: string,
  data: Record<string, unknown>,
) {
  return request.put(path, { headers: user.authHeaders, data });
}

/** Expects a 400 whose message matches `message`. */
async function expectBadRequest(
  res: APIResponse,
  label: string,
  message: RegExp,
) {
  expect.soft(res.status(), label).toBe(400);
  expect.soft((await res.json()).error, label).toMatch(message);
}

async function expectPlanLimit(res: APIResponse, label: string) {
  expect.soft(res.status(), label).toBe(403);
  expect.soft(await res.json(), label).toEqual({
    error: expect.stringContaining("Your Free plan allows up to 1"),
    planLimitReached: true,
    requiredPlan: "pro",
  });
}

/** A category to spend in; the user is seeded with none. */
async function createCategory(request: APIRequestContext, user: ApiUser) {
  await create(request, user, "/api/v1/categories", {
    name: "Test spending",
    color: "#f97316",
    icon: "utensils",
    type: "expense",
  });
  return "Test spending";
}

function spend(
  request: APIRequestContext,
  user: ApiUser,
  where: { creditCardId: string } | { bankAccountId: string },
  overrides: Record<string, unknown> = {},
) {
  return create(request, user, "/api/v1/transactions", {
    name: "Lunch",
    amount: 100,
    date: new Date().toISOString(),
    category: "Test spending",
    ...where,
    ...overrides,
  });
}

test.describe("credit cards", () => {
  test("a card is created, read, edited and deleted, with its currency", async ({
    request,
  }) => {
    const user = await seedApiUser(request);

    const card = await create(request, user, "/api/v1/credit-cards", CARD);
    expect(card).toMatchObject({
      ...CARD,
      availableBalance: 5000,
      userId: user.userId,
    });

    expect(await get(request, user, "/api/v1/credit-cards")).toEqual([
      expect.objectContaining({ id: card.id, currency: "USD" }),
    ]);

    const edited = await put(request, user, `/api/v1/credit-cards/${card.id}`, {
      name: "Visa Gold",
      billGenerationDate: 12,
      paymentDate: 2,
      cardLimit: 5000,
      currency: "EUR",
    });
    expect(edited.status()).toBe(200);
    const expected = {
      name: "Visa Gold",
      billGenerationDate: 12,
      paymentDate: 2,
      cardLimit: 5000,
      currency: "EUR",
    };
    expect(await edited.json()).toMatchObject(expected);
    expect(
      await get(request, user, `/api/v1/credit-cards/${card.id}`),
    ).toMatchObject(expected);

    const deleted = await request.delete(`/api/v1/credit-cards/${card.id}`, {
      headers: user.authHeaders,
    });
    expect(deleted.status()).toBe(204);
    const gone = await request.get(`/api/v1/credit-cards/${card.id}`, {
      headers: user.authHeaders,
    });
    expect(gone.status()).toBe(404);
    expect(await get(request, user, "/api/v1/credit-cards")).toEqual([]);
  });

  test("a card created without a currency is in AED", async ({ request }) => {
    const user = await seedApiUser(request);
    const { name, billGenerationDate, paymentDate, cardLimit } = CARD;

    const card = await create(request, user, "/api/v1/credit-cards", {
      name,
      billGenerationDate,
      paymentDate,
      cardLimit,
    });

    expect(card.currency).toBe("AED");
  });

  test("the name is cleaned up and fields the client doesn't own are ignored", async ({
    request,
  }) => {
    const user = await seedApiUser(request);
    const other = await seedApiUser(request);

    const card = await create(request, user, "/api/v1/credit-cards", {
      ...CARD,
      name: "  <b>Visa</b> ",
      userId: other.userId,
      availableBalance: 99_999,
    });

    expect(card).toMatchObject({
      name: "Visa",
      userId: user.userId,
      availableBalance: CARD.cardLimit,
    });
    expect(await get(request, other, "/api/v1/credit-cards")).toEqual([]);
  });

  test("invalid fields are a 400 and create nothing", async ({ request }) => {
    const user = await seedApiUser(request);
    const invalid: [string, Record<string, unknown>, RegExp][] = [
      ["bill day 0", { billGenerationDate: 0 }, /between 1 and 31/],
      ["bill day 32", { billGenerationDate: 32 }, /between 1 and 31/],
      ["bill day 15.5", { billGenerationDate: 15.5 }, /./],
      ["bill day 'abc'", { billGenerationDate: "abc" }, /./],
      ["payment day 0", { paymentDate: 0 }, /between 1 and 31/],
      ["payment day 10.5", { paymentDate: 10.5 }, /./],
      ["name over 100 characters", { name: "x".repeat(101) }, /too long/],
      ["empty name", { name: "" }, /required/],
      ["name of only spaces", { name: "   " }, /required/],
      ["name of only tags", { name: "<b></b>" }, /required/],
      ["zero limit", { cardLimit: 0 }, /greater than 0/],
      ["negative limit", { cardLimit: -5 }, /greater than 0/],
      ["unsupported currency", { currency: "XYZ" }, /Invalid currency/],
      ["missing limit", { cardLimit: undefined }, /./],
    ];

    for (const [label, overrides, message] of invalid) {
      const res = await request.post("/api/v1/credit-cards", {
        headers: user.authHeaders,
        data: { ...CARD, ...overrides },
      });
      await expectBadRequest(res, label, message);
    }
    for (const [label, data] of [
      ["a JSON array", "[]"],
      ["JSON null", "null"],
      ["text that isn't JSON", "{ not json"],
    ] as const) {
      const res = await request.post("/api/v1/credit-cards", {
        headers: { ...user.authHeaders, "Content-Type": "application/json" },
        data,
      });
      await expectBadRequest(res, label, /Invalid JSON body/);
    }

    expect(await get(request, user, "/api/v1/credit-cards")).toEqual([]);
  });

  test("an edit with invalid fields is a 400 and changes nothing", async ({
    request,
  }) => {
    const user = await seedApiUser(request);
    const card = await create(request, user, "/api/v1/credit-cards", CARD);
    const invalid: [string, Record<string, unknown>, RegExp][] = [
      ["bill day 32", { billGenerationDate: 32 }, /between 1 and 31/],
      ["bill day 1.5", { billGenerationDate: 1.5 }, /./],
      ["name over 100 characters", { name: "x".repeat(101) }, /too long/],
      ["empty name", { name: "" }, /required/],
      ["zero limit", { cardLimit: 0 }, /greater than 0/],
      ["unsupported currency", { currency: "XYZ" }, /Invalid currency/],
    ];

    for (const [label, data, message] of invalid) {
      const res = await put(
        request,
        user,
        `/api/v1/credit-cards/${card.id}`,
        data,
      );
      await expectBadRequest(res, label, message);
    }
    const notJson = await request.put(`/api/v1/credit-cards/${card.id}`, {
      headers: { ...user.authHeaders, "Content-Type": "application/json" },
      data: "{ not json",
    });
    await expectBadRequest(notJson, "text that isn't JSON", /Invalid JSON/);

    expect(
      await get(request, user, `/api/v1/credit-cards/${card.id}`),
    ).toMatchObject({ ...CARD, availableBalance: CARD.cardLimit });
  });

  test("another user's card is a 404 to read, edit and delete, and stays as it was", async ({
    request,
  }) => {
    const owner = await seedApiUser(request);
    const other = await seedApiUser(request);
    const card = await create(request, owner, "/api/v1/credit-cards", CARD);
    const path = `/api/v1/credit-cards/${card.id}`;

    const responses = {
      get: await request.get(path, { headers: other.authHeaders }),
      put: await put(request, other, path, { name: "Taken over" }),
      delete: await request.delete(path, { headers: other.authHeaders }),
      // A card that doesn't exist at all is the same answer
      missing: await put(request, other, "/api/v1/credit-cards/nope", {}),
    };
    for (const [label, res] of Object.entries(responses)) {
      expect.soft(res.status(), label).toBe(404);
      expect.soft(await res.json(), label).toEqual({
        error: "Credit card not found",
      });
    }

    expect(await get(request, owner, path)).toMatchObject({
      name: "Visa",
      userId: owner.userId,
    });
  });

  test("a request without a token is a 401", async ({ request }) => {
    const user = await seedApiUser(request);
    const card = await create(request, user, "/api/v1/credit-cards", CARD);
    const path = `/api/v1/credit-cards/${card.id}`;

    const responses = [
      await request.post("/api/v1/credit-cards", { data: CARD }),
      await request.put(path, { data: { name: "No token" } }),
      await request.delete(path),
    ];

    expect(responses.map((res) => res.status())).toEqual([401, 401, 401]);
    expect(await get(request, user, path)).toMatchObject({ name: "Visa" });
  });

  test("a Free user at the card limit gets the plan-limit 403, whatever they send", async ({
    request,
  }) => {
    const user = await seedApiUser(request, { planState: "free" });
    const card = await create(request, user, "/api/v1/credit-cards", CARD);

    for (const [label, data] of [
      ["a valid card", CARD],
      ["an invalid card", { name: "", cardLimit: -1 }],
      ["text that isn't JSON", "{ not json"],
    ] as const) {
      const res = await request.post("/api/v1/credit-cards", {
        headers: { ...user.authHeaders, "Content-Type": "application/json" },
        data,
      });
      await expectPlanLimit(res, label);
    }

    // Editing the card they have is not a new card
    const edited = await put(request, user, `/api/v1/credit-cards/${card.id}`, {
      name: "Renamed",
    });
    expect(edited.status()).toBe(200);
  });

  test("changing the limit moves the available balance by the same amount", async ({
    request,
  }) => {
    const user = await seedApiUser(request);
    await createCategory(request, user);
    const card = await create(request, user, "/api/v1/credit-cards", CARD);
    const path = `/api/v1/credit-cards/${card.id}`;
    await spend(request, user, { creditCardId: card.id }, { amount: 1200 });
    expect((await get(request, user, path)).availableBalance).toBe(3800);

    // Only the fields that change
    const raised = await put(request, user, path, { cardLimit: 8000 });
    expect(await raised.json()).toMatchObject({
      cardLimit: 8000,
      availableBalance: 6800,
    });

    // Every field, as the web form sends them
    const lowered = await put(request, user, path, {
      name: "Visa",
      billGenerationDate: 5,
      paymentDate: 25,
      cardLimit: 2000,
      currency: "USD",
    });
    expect(await lowered.json()).toMatchObject({
      cardLimit: 2000,
      availableBalance: 800,
    });

    // Anything else leaves the balance alone
    const renamed = await put(request, user, path, { name: "Renamed" });
    expect(await renamed.json()).toMatchObject({
      name: "Renamed",
      billGenerationDate: 5,
      paymentDate: 25,
      cardLimit: 2000,
      availableBalance: 800,
      currency: "USD",
    });
    const unchanged = await put(request, user, path, {});
    expect(await unchanged.json()).toMatchObject({
      name: "Renamed",
      cardLimit: 2000,
      availableBalance: 800,
    });
  });

  test("deleting a card deletes its transactions and nobody else's", async ({
    request,
  }) => {
    const user = await seedApiUser(request);
    await createCategory(request, user);
    const card = await create(request, user, "/api/v1/credit-cards", CARD);
    const keptCard = await create(request, user, "/api/v1/credit-cards", {
      ...CARD,
      name: "Kept",
    });
    const account = await create(
      request,
      user,
      "/api/v1/bank-accounts",
      ACCOUNT,
    );
    await spend(request, user, { creditCardId: card.id }, { name: "Gone 1" });
    // An installment purchase: the parent row and each installment go
    await spend(
      request,
      user,
      { creditCardId: card.id },
      { name: "Gone 2", amount: 300, installments: 3 },
    );
    await spend(
      request,
      user,
      { creditCardId: keptCard.id },
      { name: "Kept 1" },
    );
    await spend(
      request,
      user,
      { bankAccountId: account.id },
      { name: "Kept 2" },
    );
    const before = await get(request, user, "/api/v1/transactions");
    expect(before.map((t: { name: string }) => t.name).sort()).toEqual([
      "Gone 1",
      "Gone 2 (1/3)",
      "Gone 2 (2/3)",
      "Gone 2 (3/3)",
      "Kept 1",
      "Kept 2",
    ]);

    const deleted = await request.delete(`/api/v1/credit-cards/${card.id}`, {
      headers: user.authHeaders,
    });
    expect(deleted.status()).toBe(204);

    const after = await get(request, user, "/api/v1/transactions");
    expect(after.map((t: { name: string }) => t.name).sort()).toEqual([
      "Kept 1",
      "Kept 2",
    ]);
    expect(
      (await get(request, user, "/api/v1/credit-cards")).map(
        (c: { name: string }) => c.name,
      ),
    ).toEqual(["Kept"]);
  });
});

test.describe("bank accounts", () => {
  test("an account is created, read, edited and deleted, with its currency", async ({
    request,
  }) => {
    const user = await seedApiUser(request);

    const account = await create(
      request,
      user,
      "/api/v1/bank-accounts",
      ACCOUNT,
    );
    expect(account).toMatchObject({
      ...ACCOUNT,
      currentBalance: 1000,
      userId: user.userId,
    });

    expect(await get(request, user, "/api/v1/bank-accounts")).toEqual([
      expect.objectContaining({ id: account.id, currency: "EUR" }),
    ]);

    const edited = await put(
      request,
      user,
      `/api/v1/bank-accounts/${account.id}`,
      { name: "Savings", initialBalance: 1000, currency: "GBP" },
    );
    expect(edited.status()).toBe(200);
    const expected = { name: "Savings", initialBalance: 1000, currency: "GBP" };
    expect(await edited.json()).toMatchObject(expected);
    expect(
      await get(request, user, `/api/v1/bank-accounts/${account.id}`),
    ).toMatchObject(expected);

    const deleted = await request.delete(
      `/api/v1/bank-accounts/${account.id}`,
      { headers: user.authHeaders },
    );
    expect(deleted.status()).toBe(204);
    const gone = await request.get(`/api/v1/bank-accounts/${account.id}`, {
      headers: user.authHeaders,
    });
    expect(gone.status()).toBe(404);
    expect(await get(request, user, "/api/v1/bank-accounts")).toEqual([]);
  });

  test("an account created without a currency is in AED", async ({
    request,
  }) => {
    const user = await seedApiUser(request);
    const { name, initialBalance } = ACCOUNT;

    const account = await create(request, user, "/api/v1/bank-accounts", {
      name,
      initialBalance,
    });

    expect(account.currency).toBe("AED");
  });

  test("the name is cleaned up and fields the client doesn't own are ignored", async ({
    request,
  }) => {
    const user = await seedApiUser(request);
    const other = await seedApiUser(request);

    const account = await create(request, user, "/api/v1/bank-accounts", {
      ...ACCOUNT,
      name: "  <i>Checking</i> ",
      userId: other.userId,
      currentBalance: 99_999,
    });

    expect(account).toMatchObject({
      name: "Checking",
      userId: user.userId,
      currentBalance: ACCOUNT.initialBalance,
    });
    expect(await get(request, other, "/api/v1/bank-accounts")).toEqual([]);
  });

  test("invalid fields are a 400 and create nothing", async ({ request }) => {
    const user = await seedApiUser(request);
    const invalid: [string, Record<string, unknown>, RegExp][] = [
      ["negative balance", { initialBalance: -1 }, /cannot be negative/],
      ["balance 'abc'", { initialBalance: "abc" }, /./],
      ["missing balance", { initialBalance: undefined }, /./],
      ["name over 100 characters", { name: "x".repeat(101) }, /too long/],
      ["empty name", { name: "" }, /required/],
      ["name of only spaces", { name: "   " }, /required/],
      ["name of only tags", { name: "<b></b>" }, /required/],
      ["unsupported currency", { currency: "XYZ" }, /Invalid currency/],
    ];

    for (const [label, overrides, message] of invalid) {
      const res = await request.post("/api/v1/bank-accounts", {
        headers: user.authHeaders,
        data: { ...ACCOUNT, ...overrides },
      });
      await expectBadRequest(res, label, message);
    }
    for (const [label, data] of [
      ["a JSON array", "[]"],
      ["JSON null", "null"],
      ["text that isn't JSON", "{ not json"],
    ] as const) {
      const res = await request.post("/api/v1/bank-accounts", {
        headers: { ...user.authHeaders, "Content-Type": "application/json" },
        data,
      });
      await expectBadRequest(res, label, /Invalid JSON body/);
    }

    expect(await get(request, user, "/api/v1/bank-accounts")).toEqual([]);
  });

  test("an edit with invalid fields is a 400 and changes nothing", async ({
    request,
  }) => {
    const user = await seedApiUser(request);
    const account = await create(
      request,
      user,
      "/api/v1/bank-accounts",
      ACCOUNT,
    );
    const invalid: [string, Record<string, unknown>, RegExp][] = [
      ["negative balance", { initialBalance: -1 }, /cannot be negative/],
      ["name over 100 characters", { name: "x".repeat(101) }, /too long/],
      ["empty name", { name: "" }, /required/],
      ["unsupported currency", { currency: "XYZ" }, /Invalid currency/],
    ];

    for (const [label, data, message] of invalid) {
      const res = await put(
        request,
        user,
        `/api/v1/bank-accounts/${account.id}`,
        data,
      );
      await expectBadRequest(res, label, message);
    }
    const notJson = await request.put(`/api/v1/bank-accounts/${account.id}`, {
      headers: { ...user.authHeaders, "Content-Type": "application/json" },
      data: "{ not json",
    });
    await expectBadRequest(notJson, "text that isn't JSON", /Invalid JSON/);

    expect(
      await get(request, user, `/api/v1/bank-accounts/${account.id}`),
    ).toMatchObject({ ...ACCOUNT, currentBalance: ACCOUNT.initialBalance });
  });

  test("another user's account is a 404 to read, edit and delete, and stays as it was", async ({
    request,
  }) => {
    const owner = await seedApiUser(request);
    const other = await seedApiUser(request);
    const account = await create(
      request,
      owner,
      "/api/v1/bank-accounts",
      ACCOUNT,
    );
    const path = `/api/v1/bank-accounts/${account.id}`;

    const responses = {
      get: await request.get(path, { headers: other.authHeaders }),
      put: await put(request, other, path, { name: "Taken over" }),
      delete: await request.delete(path, { headers: other.authHeaders }),
      // An account that doesn't exist at all is the same answer
      missing: await put(request, other, "/api/v1/bank-accounts/nope", {}),
    };
    for (const [label, res] of Object.entries(responses)) {
      expect.soft(res.status(), label).toBe(404);
      expect.soft(await res.json(), label).toEqual({
        error: "Bank account not found",
      });
    }

    expect(await get(request, owner, path)).toMatchObject({
      name: "Checking",
      userId: owner.userId,
    });
  });

  test("a request without a token is a 401", async ({ request }) => {
    const user = await seedApiUser(request);
    const account = await create(
      request,
      user,
      "/api/v1/bank-accounts",
      ACCOUNT,
    );
    const path = `/api/v1/bank-accounts/${account.id}`;

    const responses = [
      await request.post("/api/v1/bank-accounts", { data: ACCOUNT }),
      await request.put(path, { data: { name: "No token" } }),
      await request.delete(path),
    ];

    expect(responses.map((res) => res.status())).toEqual([401, 401, 401]);
    expect(await get(request, user, path)).toMatchObject({ name: "Checking" });
  });

  test("a Free user at the account limit gets the plan-limit 403, whatever they send", async ({
    request,
  }) => {
    const user = await seedApiUser(request, { planState: "free" });
    const account = await create(
      request,
      user,
      "/api/v1/bank-accounts",
      ACCOUNT,
    );

    for (const [label, data] of [
      ["a valid account", ACCOUNT],
      ["an invalid account", { name: "", initialBalance: -1 }],
      ["text that isn't JSON", "{ not json"],
    ] as const) {
      const res = await request.post("/api/v1/bank-accounts", {
        headers: { ...user.authHeaders, "Content-Type": "application/json" },
        data,
      });
      await expectPlanLimit(res, label);
    }

    // Editing the account they have is not a new account
    const edited = await put(
      request,
      user,
      `/api/v1/bank-accounts/${account.id}`,
      { name: "Renamed" },
    );
    expect(edited.status()).toBe(200);
  });

  test("changing the initial balance moves the current balance by the same amount", async ({
    request,
  }) => {
    const user = await seedApiUser(request);
    await createCategory(request, user);
    const account = await create(
      request,
      user,
      "/api/v1/bank-accounts",
      ACCOUNT,
    );
    const path = `/api/v1/bank-accounts/${account.id}`;
    await spend(request, user, { bankAccountId: account.id }, { amount: 250 });
    expect((await get(request, user, path)).currentBalance).toBe(750);

    // Only the fields that change
    const raised = await put(request, user, path, { initialBalance: 1500 });
    expect(await raised.json()).toMatchObject({
      initialBalance: 1500,
      currentBalance: 1250,
    });

    // Every field, as the web form sends them
    const lowered = await put(request, user, path, {
      name: "Checking",
      initialBalance: 400,
      currency: "EUR",
    });
    expect(await lowered.json()).toMatchObject({
      initialBalance: 400,
      currentBalance: 150,
    });

    // Anything else leaves the balance alone
    const renamed = await put(request, user, path, { name: "Renamed" });
    expect(await renamed.json()).toMatchObject({
      name: "Renamed",
      initialBalance: 400,
      currentBalance: 150,
      currency: "EUR",
    });
    const unchanged = await put(request, user, path, {});
    expect(await unchanged.json()).toMatchObject({
      name: "Renamed",
      initialBalance: 400,
      currentBalance: 150,
    });
  });

  test("deleting an account deletes its transactions and nobody else's", async ({
    request,
  }) => {
    const user = await seedApiUser(request);
    await createCategory(request, user);
    const account = await create(
      request,
      user,
      "/api/v1/bank-accounts",
      ACCOUNT,
    );
    const keptAccount = await create(request, user, "/api/v1/bank-accounts", {
      ...ACCOUNT,
      name: "Kept",
    });
    const card = await create(request, user, "/api/v1/credit-cards", CARD);
    await spend(
      request,
      user,
      { bankAccountId: account.id },
      { name: "Gone 1" },
    );
    await spend(
      request,
      user,
      { bankAccountId: account.id },
      { name: "Gone 2" },
    );
    await spend(
      request,
      user,
      { bankAccountId: keptAccount.id },
      { name: "Kept 1" },
    );
    await spend(request, user, { creditCardId: card.id }, { name: "Kept 2" });

    const deleted = await request.delete(
      `/api/v1/bank-accounts/${account.id}`,
      { headers: user.authHeaders },
    );
    expect(deleted.status()).toBe(204);

    const after = await get(request, user, "/api/v1/transactions");
    expect(after.map((t: { name: string }) => t.name).sort()).toEqual([
      "Kept 1",
      "Kept 2",
    ]);
    expect(
      (await get(request, user, "/api/v1/bank-accounts")).map(
        (a: { name: string }) => a.name,
      ),
    ).toEqual(["Kept"]);
  });
});

// Numbers are taken as real numbers or plain decimal strings (what the web
// forms send) and nothing else
const NOT_NUMBERS: [string, unknown][] = [
  ["an array", [5]],
  ["a boolean", true],
  ["null", null],
  ["an empty string", ""],
  ["padded with spaces", " 100 "],
  ["hex", "0x10"],
  ["exponent notation", "1e3"],
  ["words", "abc"],
  ["an object", { value: 5 }],
];

test.describe("number inputs", () => {
  test("a card's limit and days take only numbers and plain decimal strings", async ({
    request,
  }) => {
    const user = await seedApiUser(request);
    const post = (data: Record<string, unknown> | string) =>
      request.post("/api/v1/credit-cards", {
        headers: { ...user.authHeaders, "Content-Type": "application/json" },
        data,
      });

    for (const [label, value] of NOT_NUMBERS) {
      await expectBadRequest(
        await post({ ...CARD, cardLimit: value }),
        `limit ${label}`,
        /Card limit must be a number/,
      );
      await expectBadRequest(
        await post({ ...CARD, billGenerationDate: value }),
        `bill day ${label}`,
        /Bill generation date must be/,
      );
      await expectBadRequest(
        await post({ ...CARD, paymentDate: value }),
        `payment day ${label}`,
        /Payment date must be/,
      );
    }
    // 1e999 can't be sent as a JS number, so as the JSON text
    await expectBadRequest(
      await post(
        `{"name":"x","billGenerationDate":1,"paymentDate":1,"cardLimit":1e999}`,
      ),
      "limit 1e999",
      /Card limit must be a number/,
    );
    await expectBadRequest(
      await post({ ...CARD, cardLimit: 1e308 }),
      "limit 1e308",
      /too large/,
    );
    await expectBadRequest(
      await post({ ...CARD, cardLimit: 1e12 + 1 }),
      "limit over the maximum",
      /too large/,
    );
    await expectBadRequest(
      await post({ ...CARD, billGenerationDate: "1.5" }),
      "bill day '1.5'",
      /whole number/,
    );
    expect(await get(request, user, "/api/v1/credit-cards")).toEqual([]);

    // Numeric strings, as the web form sends them, still work
    const res = await post({
      ...CARD,
      billGenerationDate: "5",
      paymentDate: "25",
      cardLimit: "1500.50",
    });
    expect(res.status(), await res.text()).toBe(201);
    expect(await res.json()).toMatchObject({
      billGenerationDate: 5,
      paymentDate: 25,
      cardLimit: 1500.5,
      availableBalance: 1500.5,
    });
  });

  test("an account's initial balance takes only numbers and plain decimal strings", async ({
    request,
  }) => {
    const user = await seedApiUser(request);
    const post = (data: Record<string, unknown> | string) =>
      request.post("/api/v1/bank-accounts", {
        headers: { ...user.authHeaders, "Content-Type": "application/json" },
        data,
      });

    for (const [label, value] of NOT_NUMBERS) {
      await expectBadRequest(
        await post({ ...ACCOUNT, initialBalance: value }),
        `balance ${label}`,
        /Initial balance must be a number/,
      );
    }
    await expectBadRequest(
      await post(`{"name":"x","initialBalance":1e999}`),
      "balance 1e999",
      /Initial balance must be a number/,
    );
    await expectBadRequest(
      await post({ ...ACCOUNT, initialBalance: 1e308 }),
      "balance 1e308",
      /too large/,
    );
    expect(await get(request, user, "/api/v1/bank-accounts")).toEqual([]);

    const res = await post({ ...ACCOUNT, initialBalance: "250.5" });
    expect(res.status(), await res.text()).toBe(201);
    expect(await res.json()).toMatchObject({
      initialBalance: 250.5,
      currentBalance: 250.5,
    });
    // Zero is a valid balance
    const zero = await put(
      request,
      user,
      `/api/v1/bank-accounts/${(await res.json()).id}`,
      { initialBalance: "0" },
    );
    expect(zero.status(), await zero.text()).toBe(200);
    expect(await zero.json()).toMatchObject({ initialBalance: 0 });
  });

  test("an edit refuses the same non-numbers and changes nothing", async ({
    request,
  }) => {
    const user = await seedApiUser(request);
    const card = await create(request, user, "/api/v1/credit-cards", CARD);
    const account = await create(
      request,
      user,
      "/api/v1/bank-accounts",
      ACCOUNT,
    );

    for (const [label, value] of NOT_NUMBERS) {
      await expectBadRequest(
        await put(request, user, `/api/v1/credit-cards/${card.id}`, {
          cardLimit: value,
        }),
        `card limit ${label}`,
        /Card limit must be a number/,
      );
      await expectBadRequest(
        await put(request, user, `/api/v1/bank-accounts/${account.id}`, {
          initialBalance: value,
        }),
        `balance ${label}`,
        /Initial balance must be a number/,
      );
    }
    expect(
      await get(request, user, `/api/v1/credit-cards/${card.id}`),
    ).toMatchObject({ cardLimit: 5000, availableBalance: 5000 });
    expect(
      await get(request, user, `/api/v1/bank-accounts/${account.id}`),
    ).toMatchObject({ initialBalance: 1000, currentBalance: 1000 });
  });
});

test.describe("limit and currency changes", () => {
  test("a card's limit can't go below what's already used", async ({
    request,
  }) => {
    const user = await seedApiUser(request);
    await createCategory(request, user);
    const card = await create(request, user, "/api/v1/credit-cards", CARD);
    const path = `/api/v1/credit-cards/${card.id}`;
    await spend(request, user, { creditCardId: card.id }, { amount: 1200 });

    await expectBadRequest(
      await put(request, user, path, { cardLimit: 1199.99 }),
      "limit below used",
      /Limit can't be lower than the amount already used/,
    );
    // The web form sends every field, as strings
    await expectBadRequest(
      await put(request, user, path, {
        name: "Visa",
        billGenerationDate: "5",
        paymentDate: "25",
        cardLimit: "1000",
        currency: "USD",
      }),
      "limit below used, as strings",
      /Limit can't be lower than the amount already used/,
    );
    expect(await get(request, user, path)).toMatchObject({
      cardLimit: 5000,
      availableBalance: 3800,
    });

    // Exactly what's used is fine; nothing is left available
    const exact = await put(request, user, path, { cardLimit: 1200 });
    expect(exact.status(), await exact.text()).toBe(200);
    expect(await exact.json()).toMatchObject({
      cardLimit: 1200,
      availableBalance: 0,
    });
  });

  test("a card's currency can be changed until it has transactions", async ({
    request,
  }) => {
    const user = await seedApiUser(request);
    await createCategory(request, user);
    const card = await create(request, user, "/api/v1/credit-cards", CARD);
    const path = `/api/v1/credit-cards/${card.id}`;

    const changed = await put(request, user, path, { currency: "EUR" });
    expect(changed.status(), await changed.text()).toBe(200);
    expect((await changed.json()).currency).toBe("EUR");

    await spend(request, user, { creditCardId: card.id });
    await expectBadRequest(
      await put(request, user, path, { currency: "GBP" }),
      "currency change with transactions",
      /Currency can't be changed once the card has transactions/,
    );
    // Sending the card's own currency, as the web form does, is not a change
    const same = await put(request, user, path, {
      ...CARD,
      currency: "EUR",
      name: "Renamed",
    });
    expect(same.status(), await same.text()).toBe(200);
    expect(await same.json()).toMatchObject({
      name: "Renamed",
      currency: "EUR",
    });
  });

  test("an account's currency can be changed until it has transactions", async ({
    request,
  }) => {
    const user = await seedApiUser(request);
    await createCategory(request, user);
    const account = await create(
      request,
      user,
      "/api/v1/bank-accounts",
      ACCOUNT,
    );
    const path = `/api/v1/bank-accounts/${account.id}`;

    const changed = await put(request, user, path, { currency: "GBP" });
    expect(changed.status(), await changed.text()).toBe(200);
    expect((await changed.json()).currency).toBe("GBP");

    await spend(request, user, { bankAccountId: account.id });
    await expectBadRequest(
      await put(request, user, path, { currency: "USD" }),
      "currency change with transactions",
      /Currency can't be changed once the account has transactions/,
    );
    const same = await put(request, user, path, {
      ...ACCOUNT,
      currency: "GBP",
      name: "Renamed",
    });
    expect(same.status(), await same.text()).toBe(200);
    expect(await same.json()).toMatchObject({
      name: "Renamed",
      currency: "GBP",
    });
  });
});
