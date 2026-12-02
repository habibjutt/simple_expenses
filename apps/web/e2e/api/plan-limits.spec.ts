import {
  test,
  expect,
  type APIRequestContext,
  type APIResponse,
} from "@playwright/test";
import { seedApiUser, type ApiUser } from "../fixtures/api";

// The Free plan allows 1 card, 1 account and 100 transactions a month
// (lib/plans.ts). Trial and Pro have no count limits.
//
// The monthly cap counts transactions *created* this (UTC) month, whatever
// date they carry. Seeded users get 'transactionsThisMonth' of them, created
// now, in one bank account.

const CARD = {
  name: "Test Card",
  billGenerationDate: 1,
  paymentDate: 10,
  cardLimit: 5000,
};
const ACCOUNT = { name: "Test Account", initialBalance: 1000 };

/** Parallel requests per burst. proxy.ts allows 40 v1 writes a minute per IP. */
const BURST = 15;

async function expectPlanLimit(res: APIResponse) {
  expect(res.status()).toBe(403);
  expect(await res.json()).toMatchObject({
    error: expect.any(String),
    planLimitReached: true,
    requiredPlan: "pro",
  });
}

/** The middle of last month, so it is never this month. */
function lastMonth(): string {
  const now = new Date();
  return new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 15, 12),
  ).toISOString();
}

/**
 * Creates the one category the transactions use and returns the id of the bank
 * account that `transactionsThisMonth` seeded. v1 only accepts a category the
 * user owns, so afterwards only the plan limit can refuse a transaction. Food
 * is not one of the default categories every user starts with, so it is new.
 */
async function prepareSeededAccount(
  request: APIRequestContext,
  user: ApiUser,
): Promise<string> {
  const accountsRes = await request.get("/api/v1/bank-accounts", {
    headers: user.authHeaders,
  });
  const [account] = await accountsRes.json();

  const categoryRes = await request.post("/api/v1/categories", {
    headers: user.authHeaders,
    data: { name: "Food", color: "#f97316", icon: "utensils", type: "expense" },
  });
  expect(categoryRes.status()).toBe(201);
  return account.id as string;
}

function postTransaction(
  request: APIRequestContext,
  user: ApiUser,
  accountId: string,
  overrides: Record<string, unknown> = {},
) {
  return request.post("/api/v1/transactions", {
    headers: user.authHeaders,
    data: {
      name: "Lunch",
      amount: 25,
      date: new Date().toISOString(),
      category: "Food",
      bankAccountId: accountId,
      ...overrides,
    },
  });
}

/** Posts one transaction to the bank account that `transactionsThisMonth` seeded. */
async function addTransactionToSeededAccount(
  request: APIRequestContext,
  user: ApiUser,
) {
  const accountId = await prepareSeededAccount(request, user);
  return { res: await postTransaction(request, user, accountId), accountId };
}

/** Expects exactly one of the parallel requests to win and the rest to hit the plan limit. */
async function expectOneWinner(responses: APIResponse[]) {
  const statuses = responses.map((res) => res.status()).sort();
  expect(statuses).toEqual([201, ...Array(responses.length - 1).fill(403)]);
  for (const res of responses.filter((r) => r.status() === 403)) {
    await expectPlanLimit(res);
  }
}

test.describe("free plan", () => {
  test("a second credit card is refused", async ({ request }) => {
    const user = await seedApiUser(request, { planState: "free" });
    const addCard = () =>
      request.post("/api/v1/credit-cards", {
        headers: user.authHeaders,
        data: CARD,
      });

    expect((await addCard()).status()).toBe(201);
    await expectPlanLimit(await addCard());

    const cards = await request.get("/api/v1/credit-cards", {
      headers: user.authHeaders,
    });
    expect(await cards.json()).toHaveLength(1);
  });

  test("a second bank account is refused", async ({ request }) => {
    const user = await seedApiUser(request, { planState: "free" });
    const addAccount = () =>
      request.post("/api/v1/bank-accounts", {
        headers: user.authHeaders,
        data: ACCOUNT,
      });

    expect((await addAccount()).status()).toBe(201);
    await expectPlanLimit(await addAccount());

    const accounts = await request.get("/api/v1/bank-accounts", {
      headers: user.authHeaders,
    });
    expect(await accounts.json()).toHaveLength(1);
  });

  test("the 101st transaction this month is refused", async ({ request }) => {
    const user = await seedApiUser(request, {
      planState: "free",
      transactionsThisMonth: 100,
    });

    const { res, accountId } = await addTransactionToSeededAccount(
      request,
      user,
    );
    await expectPlanLimit(res);

    const transactions = await request.get(
      `/api/v1/transactions?bankAccountId=${accountId}`,
      { headers: user.authHeaders },
    );
    expect(await transactions.json()).toHaveLength(100);
  });
});

// Each guard counts before its route inserts, so without a per-user lock
// every request in a burst counts the same rows and they all pass.
test.describe("free plan, parallel requests", () => {
  test("only one of several credit cards is created", async ({ request }) => {
    const user = await seedApiUser(request, { planState: "free" });

    const responses = await Promise.all(
      Array.from({ length: BURST }, () =>
        request.post("/api/v1/credit-cards", {
          headers: user.authHeaders,
          data: CARD,
        }),
      ),
    );
    await expectOneWinner(responses);

    const cards = await request.get("/api/v1/credit-cards", {
      headers: user.authHeaders,
    });
    expect(await cards.json()).toHaveLength(1);
  });

  test("only one of several bank accounts is created", async ({ request }) => {
    const user = await seedApiUser(request, { planState: "free" });

    const responses = await Promise.all(
      Array.from({ length: BURST }, () =>
        request.post("/api/v1/bank-accounts", {
          headers: user.authHeaders,
          data: ACCOUNT,
        }),
      ),
    );
    await expectOneWinner(responses);

    const accounts = await request.get("/api/v1/bank-accounts", {
      headers: user.authHeaders,
    });
    expect(await accounts.json()).toHaveLength(1);
  });

  test("transactions stop at the monthly cap", async ({ request }) => {
    const user = await seedApiUser(request, {
      planState: "free",
      transactionsThisMonth: 99,
    });
    const accountId = await prepareSeededAccount(request, user);

    const responses = await Promise.all(
      Array.from({ length: BURST }, () =>
        postTransaction(request, user, accountId),
      ),
    );
    await expectOneWinner(responses);

    const transactions = await request.get(
      `/api/v1/transactions?bankAccountId=${accountId}`,
      { headers: user.authHeaders },
    );
    expect(await transactions.json()).toHaveLength(100);

    // Only the winner touched the balance (the seeded account holds 100000).
    const accounts = await request.get("/api/v1/bank-accounts", {
      headers: user.authHeaders,
    });
    expect((await accounts.json())[0].currentBalance).toBe(100_000 - 25);
  });
});

// Counting by transaction date let a user back-date entries to last month
// (not counted yet) and then move them into this one.
test.describe("free plan, monthly cap counts creations", () => {
  test("a transaction dated last month is refused at the cap", async ({
    request,
  }) => {
    const user = await seedApiUser(request, {
      planState: "free",
      transactionsThisMonth: 100,
    });
    const accountId = await prepareSeededAccount(request, user);

    await expectPlanLimit(
      await postTransaction(request, user, accountId, { date: lastMonth() }),
    );
  });

  test("back-dating and then editing the date cannot beat the cap", async ({
    request,
  }) => {
    const user = await seedApiUser(request, {
      planState: "free",
      transactionsThisMonth: 99,
    });
    const accountId = await prepareSeededAccount(request, user);

    // The 100th creation this month fits whatever date it carries...
    const backdated = await postTransaction(request, user, accountId, {
      date: lastMonth(),
    });
    expect(backdated.status()).toBe(201);
    // ...so a 101st does not, even though nothing is dated this month yet.
    await expectPlanLimit(
      await postTransaction(request, user, accountId, { date: lastMonth() }),
    );

    // Moving the first one into this month changes nothing.
    const moved = await request.put(
      `/api/v1/transactions/${(await backdated.json()).id}`,
      { headers: user.authHeaders, data: { date: new Date().toISOString() } },
    );
    expect(moved.status()).toBe(200);
    await expectPlanLimit(await postTransaction(request, user, accountId));
  });
});

for (const planState of ["trial", "pro"] as const) {
  test.describe(`${planState} plan`, () => {
    test("a second credit card and bank account are created", async ({
      request,
    }) => {
      const user = await seedApiUser(request, { planState });

      for (const [path, data] of [
        ["/api/v1/credit-cards", CARD],
        ["/api/v1/bank-accounts", ACCOUNT],
      ] as const) {
        for (let i = 0; i < 2; i++) {
          const res = await request.post(path, {
            headers: user.authHeaders,
            data,
          });
          expect(res.status(), `${path} #${i + 1}`).toBe(201);
        }
      }
    });

    test("the 101st transaction this month is created", async ({ request }) => {
      const user = await seedApiUser(request, {
        planState,
        transactionsThisMonth: 100,
      });

      const { res } = await addTransactionToSeededAccount(request, user);
      expect(res.status()).toBe(201);
    });

    test("parallel transactions all land and the balance adds up", async ({
      request,
    }) => {
      const user = await seedApiUser(request, {
        planState,
        transactionsThisMonth: 1,
      });
      const accountId = await prepareSeededAccount(request, user);

      const responses = await Promise.all(
        Array.from({ length: BURST }, () =>
          postTransaction(request, user, accountId),
        ),
      );
      expect(responses.map((res) => res.status())).toEqual(
        Array(BURST).fill(201),
      );

      // The seeded account holds 100000; a lost update would leave more.
      const accounts = await request.get("/api/v1/bank-accounts", {
        headers: user.authHeaders,
      });
      expect((await accounts.json())[0].currentBalance).toBe(
        100_000 - 25 * BURST,
      );
    });
  });
}

// An export the plan doesn't include is the same plan-limit response the
// create routes send, with the plan that unlocks it.
for (const planState of ["free", "pro"] as const) {
  test(`${planState} plan: CSV exports are refused as a plan limit`, async ({
    request,
  }) => {
    const user = await seedApiUser(request, { planState });

    for (const path of [
      "/api/v1/transactions/export",
      "/api/v1/reports/export?tab=categories&month=1&year=2026",
    ]) {
      const res = await request.get(path, { headers: user.authHeaders });
      expect(res.status(), path).toBe(403);
      expect(await res.json(), path).toMatchObject({
        error: expect.any(String),
        planLimitReached: true,
        requiredPlan: "premium",
      });
    }
  });
}
