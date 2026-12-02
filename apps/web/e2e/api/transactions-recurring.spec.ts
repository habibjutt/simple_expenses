import { test, expect, type APIRequestContext } from "@playwright/test";
import { seedApiUser, randomTestIp, type ApiUser } from "../fixtures/api";

// Recurring transactions over v1: recurring fields on PUT (same rules as
// create, original only), pause/resume with PATCH, and the cron skipping
// paused and ended originals without creating a repeat twice.

const CATEGORY = "Recurring Test";
const CRON_SECRET =
  process.env.BILLING_TEST_CRON_SECRET ?? "local-test-cron-secret";

/** Today (UTC) plus `days`, as the YYYY-MM-DD string the apps send. */
function day(days = 0): string {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

interface Tx {
  id: string;
  name: string;
  date: string;
  isRecurring: boolean;
  recurringFrequency: string | null;
  recurringEndDate: string | null;
  isRecurringActive: boolean;
  nextRecurDate: string | null;
  parentRecurringId: string | null;
}

async function setup(request: APIRequestContext, balance = 10_000) {
  const user = await seedApiUser(request);
  const cat = await request.post("/api/v1/categories", {
    headers: user.authHeaders,
    data: { name: CATEGORY, color: "#f97316", icon: "tag", type: "expense" },
  });
  expect(cat.status()).toBe(201);
  const acc = await request.post("/api/v1/bank-accounts", {
    headers: user.authHeaders,
    data: { name: "Checking", initialBalance: balance },
  });
  expect(acc.status()).toBe(201);
  return { user, accountId: (await acc.json()).id as string };
}

async function add(
  request: APIRequestContext,
  user: ApiUser,
  accountId: string,
  overrides: Record<string, unknown> = {},
): Promise<Tx> {
  const res = await request.post("/api/v1/transactions", {
    headers: user.authHeaders,
    data: {
      name: "Rent",
      amount: 100,
      date: day(),
      category: CATEGORY,
      bankAccountId: accountId,
      ...overrides,
    },
  });
  expect(res.status()).toBe(201);
  return res.json();
}

const put = (
  request: APIRequestContext,
  user: ApiUser,
  id: string,
  data: Record<string, unknown>,
) =>
  request.put(`/api/v1/transactions/${id}`, {
    headers: user.authHeaders,
    data,
  });

const patch = (
  request: APIRequestContext,
  user: ApiUser,
  id: string,
  data: unknown,
) =>
  request.patch(`/api/v1/transactions/${id}/recurring`, {
    headers: user.authHeaders,
    data: data as Record<string, unknown>,
  });

async function list(request: APIRequestContext, user: ApiUser): Promise<Tx[]> {
  const res = await request.get("/api/v1/transactions", {
    headers: user.authHeaders,
  });
  expect(res.status()).toBe(200);
  return res.json();
}

const runCron = (request: APIRequestContext) =>
  request.get("/api/cron/recurring-transactions", {
    headers: {
      Authorization: `Bearer ${CRON_SECRET}`,
      "X-Forwarded-For": randomTestIp(),
    },
  });

test.describe("recurring fields on edit", () => {
  test("a plain transaction can be made recurring, changed and turned off", async ({
    request,
  }) => {
    const { user, accountId } = await setup(request);
    const tx = await add(request, user, accountId);
    expect(tx.isRecurring).toBe(false);

    const on = await put(request, user, tx.id, {
      isRecurring: true,
      recurringFrequency: "weekly",
      recurringEndDate: day(60),
    });
    expect(on.status()).toBe(200);
    expect(await on.json()).toMatchObject({
      isRecurring: true,
      recurringFrequency: "weekly",
      isRecurringActive: true,
      parentRecurringId: null,
    });
    const onBody: Tx = await (
      await request.get("/api/v1/transactions", { headers: user.authHeaders })
    )
      .json()
      .then((rows: Tx[]) => rows.find((r) => r.id === tx.id)!);
    expect(onBody.recurringEndDate?.slice(0, 10)).toBe(day(60));
    expect(onBody.nextRecurDate?.slice(0, 10)).toBe(day(7));

    // Changing the frequency reschedules; the end date stays
    const monthly = await put(request, user, tx.id, {
      recurringFrequency: "daily",
    });
    expect(monthly.status()).toBe(200);
    expect(await monthly.json()).toMatchObject({
      recurringFrequency: "daily",
      isRecurring: true,
    });
    expect((await (await monthly).json()).nextRecurDate.slice(0, 10)).toBe(
      day(1),
    );

    // Clearing the end date
    const cleared = await put(request, user, tx.id, { recurringEndDate: null });
    expect((await cleared.json()).recurringEndDate).toBeNull();

    const off = await put(request, user, tx.id, { isRecurring: false });
    expect(off.status()).toBe(200);
    expect(await off.json()).toMatchObject({
      isRecurring: false,
      recurringFrequency: null,
      recurringEndDate: null,
      isRecurringActive: false,
      nextRecurDate: null,
    });
  });

  test("validation matches create", async ({ request }) => {
    const { user, accountId } = await setup(request);
    const tx = await add(request, user, accountId);

    for (const data of [
      { isRecurring: true }, // no frequency
      { isRecurring: true, recurringFrequency: "hourly" },
      {
        isRecurring: true,
        recurringFrequency: "daily",
        recurringEndDate: "nope",
      },
      {
        isRecurring: true,
        recurringFrequency: "daily",
        recurringEndDate: day(-5),
      }, // before the start
      { isRecurring: "yes" },
    ]) {
      const res = await put(request, user, tx.id, data);
      expect(res.status(), JSON.stringify(data)).toBe(400);
    }
    // Nothing changed
    const rows = await list(request, user);
    expect(rows.find((r) => r.id === tx.id)?.isRecurring).toBe(false);

    // Moving the start past the end date of a recurring one is refused too
    const rec = await add(request, user, accountId, {
      isRecurring: true,
      recurringFrequency: "monthly",
      recurringEndDate: day(30),
    });
    expect((await put(request, user, rec.id, { date: day(40) })).status()).toBe(
      400,
    );
  });

  test("a frequency or end date needs isRecurring on a plain original", async ({
    request,
  }) => {
    const { user, accountId } = await setup(request);
    const tx = await add(request, user, accountId);
    for (const data of [
      { recurringFrequency: "daily" },
      { recurringEndDate: day(30) },
    ]) {
      expect((await put(request, user, tx.id, data)).status()).toBe(400);
    }
    // What the web form sends for a plain row is still fine
    expect(
      (
        await put(request, user, tx.id, {
          isRecurring: false,
          recurringFrequency: null,
          recurringEndDate: null,
        })
      ).status(),
    ).toBe(200);
  });

  test("turning repeating off and on again doesn't repeat a date twice", async ({
    request,
  }) => {
    const { user, accountId } = await setup(request, 10_000);
    const parent = await add(request, user, accountId, {
      date: day(-3),
      isRecurring: true,
      recurringFrequency: "daily",
    });
    for (let i = 0; i < 3; i++) {
      expect((await runCron(request)).status()).toBe(200);
    }
    const mine = async () =>
      (await list(request, user)).filter(
        (r) => r.parentRecurringId === parent.id,
      );
    const before = (await mine()).map((r) => r.date.slice(0, 10)).sort();
    expect(before).toEqual([day(-2), day(-1), day()]);

    expect(
      (await put(request, user, parent.id, { isRecurring: false })).status(),
    ).toBe(200);
    const on = await put(request, user, parent.id, {
      isRecurring: true,
      recurringFrequency: "daily",
    });
    expect(on.status()).toBe(200);
    expect((await on.json()).nextRecurDate.slice(0, 10)).toBe(day(1));

    expect((await runCron(request)).status()).toBe(200);
    const after = (await mine()).map((r) => r.date.slice(0, 10)).sort();
    expect(after).toEqual(before);
    const acc = await request.get(`/api/v1/bank-accounts/${accountId}`, {
      headers: user.authHeaders,
    });
    // The original plus one charge per date, each once
    expect((await acc.json()).currentBalance).toBe(10_000 - 100 * 4);
  });

  test("installments can't be recurring", async ({ request }) => {
    const { user } = await setup(request);
    const card = await request.post("/api/v1/credit-cards", {
      headers: user.authHeaders,
      data: {
        name: "Visa",
        billGenerationDate: 1,
        paymentDate: 10,
        cardLimit: 5000,
      },
    });
    const cardId = (await card.json()).id;
    const plan = await request.post("/api/v1/transactions", {
      headers: user.authHeaders,
      data: {
        name: "Phone",
        amount: 300,
        date: day(),
        category: CATEGORY,
        creditCardId: cardId,
        installments: 3,
      },
    });
    expect(plan.status()).toBe(201);
    const rows = await list(request, user);
    const installment = rows.find((r) => r.name.includes("(1/3)"))!;
    const res = await put(request, user, installment.id, {
      isRecurring: true,
      recurringFrequency: "monthly",
    });
    expect(res.status()).toBe(400);
    // A form's isRecurring: false is harmless
    expect(
      (
        await put(request, user, installment.id, { isRecurring: false })
      ).status(),
    ).toBe(200);
  });

  test("another user's transaction is a 404", async ({ request }) => {
    const { user, accountId } = await setup(request);
    const other = await seedApiUser(request);
    const tx = await add(request, user, accountId);
    const res = await put(request, other, tx.id, {
      isRecurring: true,
      recurringFrequency: "daily",
    });
    expect(res.status()).toBe(404);
  });
});

test.describe("pause and resume", () => {
  test("PATCH flips isRecurringActive and the cron obeys", async ({
    request,
  }) => {
    const { user, accountId } = await setup(request);
    // Both start today (nothing due), then move to yesterday so the first
    // repeat is due today. The paused one is paused before it is due, so a
    // cron run from a parallel test can't have repeated it.
    const paused = await add(request, user, accountId, {
      name: "Paused",
      isRecurring: true,
      recurringFrequency: "daily",
    });
    const active = await add(request, user, accountId, {
      name: "Active",
      isRecurring: true,
      recurringFrequency: "daily",
    });

    const p = await patch(request, user, paused.id, { active: false });
    expect(p.status()).toBe(200);
    expect((await p.json()).isRecurringActive).toBe(false);
    // Pausing again is not an error
    expect(
      (await patch(request, user, paused.id, { active: false })).status(),
    ).toBe(200);
    for (const id of [paused.id, active.id]) {
      const moved = await put(request, user, id, { date: day(-1) });
      expect(moved.status()).toBe(200);
      expect((await moved.json()).nextRecurDate.slice(0, 10)).toBe(day());
    }

    expect((await runCron(request)).status()).toBe(200);
    let rows = await list(request, user);
    expect(rows.filter((r) => r.parentRecurringId === paused.id)).toHaveLength(
      0,
    );
    const made = rows.filter((r) => r.parentRecurringId === active.id);
    expect(made).toHaveLength(1);
    expect(made[0].date.slice(0, 10)).toBe(day());
    expect(made[0].isRecurring).toBe(false);

    // A second run the same day creates nothing more
    expect((await runCron(request)).status()).toBe(200);
    rows = await list(request, user);
    expect(rows.filter((r) => r.parentRecurringId === active.id)).toHaveLength(
      1,
    );
    expect(rows.filter((r) => r.parentRecurringId === paused.id)).toHaveLength(
      0,
    );

    // Resuming skips what was missed: the next repeat is from today on
    const r = await patch(request, user, paused.id, { active: true });
    expect(r.status()).toBe(200);
    const resumed = await r.json();
    expect(resumed.isRecurringActive).toBe(true);
    expect(resumed.nextRecurDate.slice(0, 10)).toBe(day());
    expect((await runCron(request)).status()).toBe(200);
    rows = await list(request, user);
    expect(
      rows.filter((r2) => r2.parentRecurringId === paused.id),
    ).toHaveLength(1);
  });

  test("an ended original is paused, not repeated", async ({ request }) => {
    const { user, accountId } = await setup(request);
    const ended = await add(request, user, accountId, {
      name: "Ended",
      date: day(-3),
      isRecurring: true,
      recurringFrequency: "daily",
      recurringEndDate: day(-1),
    });
    expect((await runCron(request)).status()).toBe(200);
    const rows = await list(request, user);
    // Catch-up repeats up to the end date are fine; none after it
    for (const r of rows.filter((x) => x.parentRecurringId === ended.id)) {
      expect(r.date.slice(0, 10) <= day(-1)).toBe(true);
    }
    const original = rows.find((r) => r.id === ended.id)!;
    expect(original.isRecurringActive).toBe(false);

    // Resuming after the end date is refused until the end date moves
    expect(
      (await patch(request, user, ended.id, { active: true })).status(),
    ).toBe(400);
    expect(
      (
        await put(request, user, ended.id, { recurringEndDate: day(30) })
      ).status(),
    ).toBe(200);
    expect(
      (await patch(request, user, ended.id, { active: true })).status(),
    ).toBe(200);
  });

  test("resume is refused when no repeat is left before the end date", async ({
    request,
  }) => {
    const { user, accountId } = await setup(request);
    const rec = await add(request, user, accountId, {
      date: day(-10),
      isRecurring: true,
      recurringFrequency: "monthly",
      recurringEndDate: day(5),
    });
    expect(
      (await patch(request, user, rec.id, { active: false })).status(),
    ).toBe(200);
    const res = await patch(request, user, rec.id, { active: true });
    expect(res.status()).toBe(400);
    expect((await res.json()).error).toContain("No repeat is left");
  });

  test("bad bodies are 400, other users and plain rows are 404", async ({
    request,
  }) => {
    const { user, accountId } = await setup(request);
    const other = await seedApiUser(request);
    const rec = await add(request, user, accountId, {
      isRecurring: true,
      recurringFrequency: "monthly",
    });
    const plain = await add(request, user, accountId);

    for (const body of [{}, { active: "no" }, { active: null }, [], "x"]) {
      expect(
        (await patch(request, user, rec.id, body)).status(),
        JSON.stringify(body),
      ).toBe(400);
    }
    const badJson = await request.patch(
      `/api/v1/transactions/${rec.id}/recurring`,
      {
        headers: { ...user.authHeaders, "Content-Type": "application/json" },
        data: "{nope",
      },
    );
    expect(badJson.status()).toBe(400);

    expect(
      (await patch(request, other, rec.id, { active: false })).status(),
    ).toBe(404);
    expect(
      (await patch(request, user, plain.id, { active: false })).status(),
    ).toBe(404);
    expect(
      (await patch(request, user, "missing", { active: false })).status(),
    ).toBe(404);
    const noAuth = await request.patch(
      `/api/v1/transactions/${rec.id}/recurring`,
      {
        headers: { "X-Forwarded-For": randomTestIp() },
        data: { active: false },
      },
    );
    expect(noAuth.status()).toBe(401);
  });

  test("a repeat can't be paused or made recurring itself", async ({
    request,
  }) => {
    const { user, accountId } = await setup(request);
    const parent = await add(request, user, accountId, {
      date: day(-1),
      isRecurring: true,
      recurringFrequency: "daily",
    });
    expect((await runCron(request)).status()).toBe(200);
    const repeat = (await list(request, user)).find(
      (r) => r.parentRecurringId === parent.id,
    )!;
    expect(repeat).toBeTruthy();
    expect(
      (await patch(request, user, repeat.id, { active: false })).status(),
    ).toBe(404);
    expect(
      (
        await put(request, user, repeat.id, {
          isRecurring: true,
          recurringFrequency: "daily",
        })
      ).status(),
    ).toBe(400);
    // Ordinary fields are still editable on it
    expect(
      (await put(request, user, repeat.id, { notes: "hi" })).status(),
    ).toBe(200);
  });
});
