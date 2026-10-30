import { test, expect, type APIRequestContext } from "@playwright/test";
import { seedApiUser, type ApiUser } from "../fixtures/api";

// Savings goals and spending limits over v1: validation (400), isCompleted
// following the two amounts, contributions that add up under parallel requests,
// and the spending-limit upsert key.

interface Goal {
  id: string;
  name: string;
  targetAmount: number;
  currentAmount: number;
  isCompleted: boolean;
  deadline: string | null;
}

async function createGoal(
  request: APIRequestContext,
  user: ApiUser,
  overrides: Record<string, unknown> = {},
): Promise<Goal> {
  const res = await request.post("/api/v1/goals", {
    headers: user.authHeaders,
    data: { name: "Trip", targetAmount: 1000, color: "#1a9e5c", ...overrides },
  });
  expect(res.status(), await res.text()).toBe(201);
  return res.json();
}

function contribute(
  request: APIRequestContext,
  user: ApiUser,
  id: string,
  data: unknown,
) {
  return request.post(`/api/v1/goals/${id}/contribute`, {
    headers: user.authHeaders,
    data: data as Record<string, unknown>,
  });
}

function putGoal(
  request: APIRequestContext,
  user: ApiUser,
  id: string,
  data: Record<string, unknown>,
) {
  return request.put(`/api/v1/goals/${id}`, {
    headers: user.authHeaders,
    data,
  });
}

async function getGoal(request: APIRequestContext, user: ApiUser, id: string) {
  const res = await request.get(`/api/v1/goals/${id}`, {
    headers: user.authHeaders,
  });
  expect(res.status()).toBe(200);
  return (await res.json()) as Goal;
}

test.describe("savings goals over v1", () => {
  test("POST validates the body and answers 400", async ({ request }) => {
    const user = await seedApiUser(request);
    const base = { name: "Trip", targetAmount: 1000, color: "#1a9e5c" };
    const bad: [string, Record<string, unknown>, RegExp][] = [
      ["no name", { ...base, name: undefined }, /./],
      ["empty name", { ...base, name: "" }, /name is required/i],
      ["name of only tags", { ...base, name: "<i></i>" }, /name is required/i],
      ["name too long", { ...base, name: "x".repeat(101) }, /too long/i],
      ["no target", { ...base, targetAmount: undefined }, /target amount/i],
      ["zero target", { ...base, targetAmount: 0 }, /greater than 0/i],
      ["negative target", { ...base, targetAmount: -5 }, /greater than 0/i],
      ["text target", { ...base, targetAmount: "abc" }, /must be a number/i],
      ["huge target", { ...base, targetAmount: 1e15 }, /too large/i],
      ["infinite target", { ...base, targetAmount: "1e999" }, /number/i],
      ["no color", { ...base, color: "" }, /color is required/i],
      [
        "bad deadline",
        { ...base, deadline: "not a date" },
        /invalid deadline/i,
      ],
      ["deadline number", { ...base, deadline: 5 }, /invalid deadline/i],
      [
        "deadline year 1",
        { ...base, deadline: "0001-01-01" },
        /invalid deadline/i,
      ],
    ];
    for (const [label, data, message] of bad) {
      const res = await request.post("/api/v1/goals", {
        headers: user.authHeaders,
        data,
      });
      expect.soft(res.status(), label).toBe(400);
      expect.soft((await res.json()).error, label).toMatch(message);
    }
    const list = await (
      await request.get("/api/v1/goals", { headers: user.authHeaders })
    ).json();
    expect(list).toHaveLength(0);
  });

  test("a deadline is stored as that calendar day and can be cleared", async ({
    request,
  }) => {
    const user = await seedApiUser(request);
    const goal = await createGoal(request, user, { deadline: "2031-06-15" });
    expect(goal.deadline).toBe("2031-06-15T00:00:00.000Z");
    const cleared = await putGoal(request, user, goal.id, { deadline: null });
    expect(cleared.status()).toBe(200);
    expect((await cleared.json()).deadline).toBeNull();
  });

  test("an impossible calendar deadline is a 400 on POST and PUT, not rolled over", async ({
    request,
  }) => {
    const user = await seedApiUser(request);
    for (const deadline of [
      "2026-02-30",
      "2026-02-31",
      "2026-04-31",
      "2027-02-29",
      "2026-13-01",
      "2026-00-10",
      "2026-2-3",
      "2026-02-30T10:00:00Z",
    ]) {
      const res = await request.post("/api/v1/goals", {
        headers: user.authHeaders,
        data: { name: "Trip", targetAmount: 100, color: "#1a9e5c", deadline },
      });
      expect.soft(res.status(), `POST ${deadline}`).toBe(400);
    }
    const goal = await createGoal(request, user, { deadline: "2028-02-29" });
    expect(goal.deadline).toBe("2028-02-29T00:00:00.000Z");
    for (const deadline of ["2026-02-30", "2026-04-31"]) {
      const res = await putGoal(request, user, goal.id, { deadline });
      expect.soft(res.status(), `PUT ${deadline}`).toBe(400);
    }
    expect((await getGoal(request, user, goal.id)).deadline).toBe(
      "2028-02-29T00:00:00.000Z",
    );
    const list = await (
      await request.get("/api/v1/goals", { headers: user.authHeaders })
    ).json();
    expect(list).toHaveLength(1);
  });

  test("PUT validates, and ignores a client's isCompleted", async ({
    request,
  }) => {
    const user = await seedApiUser(request);
    const stranger = await seedApiUser(request);
    const goal = await createGoal(request, user);
    for (const data of [
      { name: "" },
      { targetAmount: 0 },
      { targetAmount: "abc" },
      { currentAmount: -1 },
      { currentAmount: 1e15 },
      { color: "" },
      { deadline: "garbage" },
    ]) {
      const res = await putGoal(request, user, goal.id, data);
      expect.soft(res.status(), JSON.stringify(data)).toBe(400);
    }
    expect((await getGoal(request, user, goal.id)).targetAmount).toBe(1000);

    const forced = await putGoal(request, user, goal.id, { isCompleted: true });
    expect(forced.status()).toBe(200);
    expect((await forced.json()).isCompleted).toBe(false);

    const foreign = await putGoal(request, stranger, goal.id, { name: "Mine" });
    expect(foreign.status()).toBe(404);
    const missing = await contribute(request, user, "nope", { amount: 5 });
    expect(missing.status()).toBe(404);
  });

  test("contribute validates the amount", async ({ request }) => {
    const user = await seedApiUser(request);
    const goal = await createGoal(request, user);
    for (const data of [
      {},
      { amount: 0 },
      { amount: -5 },
      { amount: "abc" },
      { amount: 1e15 },
      { amount: "1e999" },
      { amount: [5] },
    ]) {
      const res = await contribute(request, user, goal.id, data);
      expect.soft(res.status(), JSON.stringify(data)).toBe(400);
    }
    expect((await getGoal(request, user, goal.id)).currentAmount).toBe(0);
  });

  test("isCompleted follows the amounts after a contribution and an update", async ({
    request,
  }) => {
    const user = await seedApiUser(request);
    const goal = await createGoal(request, user, { targetAmount: 100 });

    let res = await contribute(request, user, goal.id, { amount: 60 });
    expect(await res.json()).toMatchObject({
      currentAmount: 60,
      isCompleted: false,
    });
    res = await contribute(request, user, goal.id, { amount: 40 });
    expect(await res.json()).toMatchObject({
      currentAmount: 100,
      isCompleted: true,
    });

    // Raising the target un-completes it, lowering it completes it again
    res = await putGoal(request, user, goal.id, { targetAmount: 500 });
    expect(await res.json()).toMatchObject({
      targetAmount: 500,
      isCompleted: false,
    });
    res = await putGoal(request, user, goal.id, { targetAmount: 80 });
    expect(await res.json()).toMatchObject({
      targetAmount: 80,
      isCompleted: true,
    });

    // Setting the saved amount directly counts too
    res = await putGoal(request, user, goal.id, { currentAmount: 10 });
    expect(await res.json()).toMatchObject({
      currentAmount: 10,
      isCompleted: false,
    });
    res = await putGoal(request, user, goal.id, { currentAmount: 80 });
    expect(await res.json()).toMatchObject({
      currentAmount: 80,
      isCompleted: true,
    });

    // What GET returns is the stored flag
    expect(await getGoal(request, user, goal.id)).toMatchObject({
      currentAmount: 80,
      isCompleted: true,
    });
  });

  test("parallel contributions add up exactly", async ({ request }) => {
    const user = await seedApiUser(request);
    const goal = await createGoal(request, user, { targetAmount: 1000 });
    const results = await Promise.all(
      Array.from({ length: 20 }, () =>
        contribute(request, user, goal.id, { amount: 25 }),
      ),
    );
    for (const r of results) expect.soft(r.status()).toBe(200);
    expect(await getGoal(request, user, goal.id)).toMatchObject({
      currentAmount: 500,
      isCompleted: false,
    });

    // Mixed with an update of the target: the flag still matches the final amounts
    await Promise.all([
      ...Array.from({ length: 10 }, () =>
        contribute(request, user, goal.id, { amount: 25 }),
      ),
      putGoal(request, user, goal.id, { targetAmount: 600 }),
    ]);
    const after = await getGoal(request, user, goal.id);
    expect(after.currentAmount).toBe(750);
    expect(after.isCompleted).toBe(true);
  });
});

test.describe("spending limits over v1", () => {
  const LIMIT = { categoryName: "Health", amount: 200, month: 5, year: 2030 };

  test("POST validates the body and answers 400", async ({ request }) => {
    const user = await seedApiUser(request);
    const bad: [string, Record<string, unknown>, RegExp][] = [
      ["no category", { ...LIMIT, categoryName: undefined }, /./],
      [
        "empty category",
        { ...LIMIT, categoryName: "" },
        /category is required/i,
      ],
      [
        "category of only tags",
        { ...LIMIT, categoryName: "<b></b>" },
        /category is required/i,
      ],
      [
        "category too long",
        { ...LIMIT, categoryName: "x".repeat(101) },
        /too long/i,
      ],
      ["no amount", { ...LIMIT, amount: undefined }, /amount/i],
      ["zero amount", { ...LIMIT, amount: 0 }, /positive/i],
      ["text amount", { ...LIMIT, amount: "abc" }, /must be a number/i],
      ["huge amount", { ...LIMIT, amount: 1e15 }, /too large/i],
      ["no month", { ...LIMIT, month: undefined }, /month/i],
      ["month 0", { ...LIMIT, month: 0 }, /between 1 and 12/i],
      ["month 13", { ...LIMIT, month: 13 }, /between 1 and 12/i],
      ["fractional month", { ...LIMIT, month: 2.5 }, /between 1 and 12/i],
      ["no year", { ...LIMIT, year: undefined }, /year/i],
      ["year 1", { ...LIMIT, year: 1 }, /invalid year/i],
      ["year 99999", { ...LIMIT, year: 99999 }, /invalid year/i],
    ];
    for (const [label, data, message] of bad) {
      const res = await request.post("/api/v1/spending-limits", {
        headers: user.authHeaders,
        data,
      });
      expect.soft(res.status(), label).toBe(400);
      expect.soft((await res.json()).error, label).toMatch(message);
    }
  });

  test("GET validates month and year", async ({ request }) => {
    const user = await seedApiUser(request);
    for (const qs of [
      "",
      "?month=5",
      "?month=13&year=2030",
      "?month=x&year=2030",
      "?month=5&year=1",
    ]) {
      const res = await request.get(`/api/v1/spending-limits${qs}`, {
        headers: user.authHeaders,
      });
      expect.soft(res.status(), qs).toBe(400);
    }
  });

  test("the upsert key is (category, month, year); the stored name is sanitized", async ({
    request,
  }) => {
    const user = await seedApiUser(request);
    const post = (data: Record<string, unknown>) =>
      request.post("/api/v1/spending-limits", {
        headers: user.authHeaders,
        data,
      });

    const first = await (await post(LIMIT)).json();
    // Same key: the amount changes, the row stays
    const again = await (await post({ ...LIMIT, amount: 350 })).json();
    expect(again).toMatchObject({ id: first.id, amount: 350 });
    // Tags and spaces are stripped before the key is looked up
    const sanitized = await (
      await post({ ...LIMIT, categoryName: "  <b>Health</b> ", amount: 400 })
    ).json();
    expect(sanitized).toMatchObject({
      id: first.id,
      categoryName: "Health",
      amount: 400,
    });
    // Another category, month or year is another limit
    const otherCategory = await (
      await post({ ...LIMIT, categoryName: "Home" })
    ).json();
    const otherMonth = await (await post({ ...LIMIT, month: 6 })).json();
    const otherYear = await (await post({ ...LIMIT, year: 2031 })).json();
    expect(
      new Set([first.id, otherCategory.id, otherMonth.id, otherYear.id]).size,
    ).toBe(4);

    const list = await (
      await request.get("/api/v1/spending-limits?month=5&year=2030", {
        headers: user.authHeaders,
      })
    ).json();
    expect(list.map((l: { categoryName: string }) => l.categoryName)).toEqual([
      "Health",
      "Home",
    ]);

    // Deleting: own limit 204, again 404
    const del = await request.delete(`/api/v1/spending-limits/${first.id}`, {
      headers: user.authHeaders,
    });
    expect(del.status()).toBe(204);
    const gone = await request.delete(`/api/v1/spending-limits/${first.id}`, {
      headers: user.authHeaders,
    });
    expect(gone.status()).toBe(404);
  });

  test("a limit needs an existing expense category; Transfer and income are refused", async ({
    request,
  }) => {
    const user = await seedApiUser(request);
    const stranger = await seedApiUser(request);
    const post = (u: ApiUser, categoryName: string) =>
      request.post("/api/v1/spending-limits", {
        headers: u.authHeaders,
        data: { ...LIMIT, categoryName },
      });
    for (const name of [
      "Nope",
      "Transfer",
      "transfer",
      "Transfer\u200b",
      "Salary", // income
    ]) {
      const res = await post(user, name);
      expect.soft(res.status(), name).toBe(400);
    }
    // Another user's category doesn't count
    await request.post("/api/v1/categories", {
      headers: stranger.authHeaders,
      data: { name: "Theirs", color: "#000", icon: "tag", type: "expense" },
    });
    expect((await post(user, "Theirs")).status()).toBe(400);
    expect((await post(stranger, "Theirs")).status()).toBe(200);
    // Nothing was stored for the refused ones
    const list = await (
      await request.get("/api/v1/spending-limits?month=5&year=2030", {
        headers: user.authHeaders,
      })
    ).json();
    expect(list).toHaveLength(0);

    // "both" is fine, and a different case lands on the category's own name
    await request.post("/api/v1/categories", {
      headers: user.authHeaders,
      data: { name: "Mixed", color: "#000", icon: "tag", type: "both" },
    });
    const both = await post(user, "mixed");
    expect(both.status()).toBe(200);
    expect((await both.json()).categoryName).toBe("Mixed");
  });
});
