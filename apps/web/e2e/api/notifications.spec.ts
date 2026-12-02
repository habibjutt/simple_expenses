import { test, expect, type APIRequestContext } from "@playwright/test";
import { seedApiUser, type ApiUser } from "../fixtures/api";

// GET /api/v1/notifications/bills follows web's rules (lib/services/notifications):
// a bill due today up to 14 days ahead, unpaid, not dismissed, its amount taken
// from the transactions in the billing window when there is no invoice row.
// POST /api/v1/notifications/dismiss marks one (or all) as read.

const CATEGORY = "Notification Test";

interface Bill {
  invoiceId: string | null;
  creditCardId: string;
  creditCardName: string;
  totalAmount: number;
  paymentDueDate: string;
  daysUntilDue: number;
  isPaid: boolean;
  currency: string;
  notificationKey: string;
}

function utcDay(offset = 0): Date {
  const now = new Date();
  return new Date(
    Date.UTC(
      now.getUTCFullYear(),
      now.getUTCMonth(),
      now.getUTCDate() + offset,
    ),
  );
}

const iso = (d: Date) => d.toISOString().slice(0, 10);

/**
 * Card dates that put a card's bill due `daysAhead` days from today, plus the
 * day its billing window ends (where a transaction lands in the bill).
 * The service picks the next month's payment date once today is on or after
 * the bill generation date, and this month's otherwise.
 */
function billDates(daysAhead: number) {
  const today = utcDay();
  const due = utcDay(daysAhead);
  if (due.getUTCMonth() !== today.getUTCMonth()) {
    // Today is past the generation date (day 1), so the bill is due next month
    return {
      billGenerationDate: 1,
      paymentDate: due.getUTCDate(),
      billStart: new Date(
        Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), 1),
      ),
    };
  }
  const gen = today.getUTCDate() + 1; // today is before it: due this month
  if (gen > 31) return null; // the 31st can't have a bill due this month
  return {
    billGenerationDate: gen,
    paymentDate: due.getUTCDate(),
    billStart: new Date(
      Date.UTC(today.getUTCFullYear(), today.getUTCMonth() - 1, gen),
    ),
  };
}

async function setup(request: APIRequestContext, user: ApiUser) {
  const res = await request.post("/api/v1/categories", {
    headers: user.authHeaders,
    data: { name: CATEGORY, color: "#f97316", icon: "tag", type: "expense" },
  });
  expect(res.status()).toBe(201);
}

/** A card whose bill falls due `daysAhead` days from now, with one spend in that bill. */
async function addCard(
  request: APIRequestContext,
  user: ApiUser,
  name: string,
  daysAhead: number,
  spend: number | null,
) {
  const dates = billDates(daysAhead);
  test.skip(!dates, "no card dates put a bill due this far ahead on the 31st");
  const { billGenerationDate, paymentDate, billStart } = dates!;
  const res = await request.post("/api/v1/credit-cards", {
    headers: user.authHeaders,
    data: {
      name,
      billGenerationDate,
      paymentDate,
      cardLimit: 100000,
      currency: "USD",
    },
  });
  expect(res.status(), await res.text()).toBe(201);
  const card = await res.json();

  if (spend !== null) {
    const tx = await request.post("/api/v1/transactions", {
      headers: user.authHeaders,
      data: {
        name: `${name} spend`,
        amount: spend,
        date: iso(billStart), // the cut-off day itself belongs to the bill
        category: CATEGORY,
        creditCardId: card.id,
      },
    });
    expect(tx.status(), await tx.text()).toBe(201);
  }
  return card as { id: string };
}

async function getBills(request: APIRequestContext, user: ApiUser) {
  const res = await request.get("/api/v1/notifications/bills", {
    headers: user.authHeaders,
  });
  expect(res.status(), await res.text()).toBe(200);
  return (await res.json()) as { count: number; bills: Bill[] };
}

function dismiss(request: APIRequestContext, user: ApiUser, data: unknown) {
  return request.post("/api/v1/notifications/dismiss", {
    headers: user.authHeaders,
    data,
  });
}

test.describe("bill notifications over v1", () => {
  test("lists bills the way web does: 14 day window, today included", async ({
    request,
  }) => {
    const user = await seedApiUser(request);
    await setup(request, user);
    const today = await addCard(request, user, "Due today", 0, 40);
    const soon = await addCard(request, user, "Due soon", 5, 120.5);
    await addCard(request, user, "Due last day", 14, 15);
    await addCard(request, user, "Too far", 20, 99);
    await addCard(request, user, "No spend", 3, null);

    const { count, bills } = await getBills(request, user);
    expect(bills.map((b) => b.creditCardName)).toEqual([
      "Due today",
      "Due soon",
      "Due last day",
    ]);
    expect(count).toBe(3);

    const [first, second] = bills;
    expect(first.creditCardId).toBe(today.id);
    expect(first.daysUntilDue).toBe(0);
    expect(first.paymentDueDate.slice(0, 10)).toBe(iso(utcDay(0)));
    expect(first.totalAmount).toBe(40);
    expect(first.currency).toBe("USD");
    expect(first.invoiceId).toBeNull(); // computed from transactions
    expect(first.isPaid).toBe(false);
    expect(first.notificationKey).toBe(`bill:${today.id}:${iso(utcDay(0))}`);

    expect(second.creditCardId).toBe(soon.id);
    expect(second.daysUntilDue).toBe(5);
    expect(second.totalAmount).toBe(120.5);
    expect(bills[2].daysUntilDue).toBe(14);
  });

  test("dismissing one bill hides it, dismissing all hides the rest", async ({
    request,
  }) => {
    const user = await seedApiUser(request);
    await setup(request, user);
    await addCard(request, user, "Card A", 2, 10);
    await addCard(request, user, "Card B", 4, 20);
    await addCard(request, user, "Card C", 6, 30);

    const before = await getBills(request, user);
    expect(before.count).toBe(3);

    const one = await dismiss(request, user, {
      id: before.bills[0].notificationKey,
    });
    expect(one.status(), await one.text()).toBe(200);
    expect(await one.json()).toEqual({ success: true });

    // Dismissing it again changes nothing
    expect(
      (
        await dismiss(request, user, { id: before.bills[0].notificationKey })
      ).status(),
    ).toBe(200);

    const afterOne = await getBills(request, user);
    expect(afterOne.bills.map((b) => b.creditCardName)).toEqual([
      "Card B",
      "Card C",
    ]);

    const all = await dismiss(request, user, { all: true });
    expect(all.status(), await all.text()).toBe(200);
    expect(await all.json()).toEqual({ success: true });
    expect(await getBills(request, user)).toEqual({ count: 0, bills: [] });
  });

  test("another user's notification id is a 404 and nothing is dismissed", async ({
    request,
  }) => {
    const owner = await seedApiUser(request);
    const other = await seedApiUser(request);
    await setup(request, owner);
    await addCard(request, owner, "Owner card", 3, 50);
    const { bills } = await getBills(request, owner);
    expect(bills).toHaveLength(1);

    const res = await dismiss(request, other, { id: bills[0].notificationKey });
    expect(res.status()).toBe(404);
    expect(typeof (await res.json()).error).toBe("string");

    const unknownCard = await dismiss(request, owner, {
      id: "bill:does-not-exist:2030-01-15",
    });
    expect(unknownCard.status()).toBe(404);

    expect((await getBills(request, owner)).count).toBe(1);
  });

  test("bad bodies are 400s", async ({ request }) => {
    const user = await seedApiUser(request);
    const bodies: [string, unknown][] = [
      ["empty object", {}],
      ["null", null],
      ["array", []],
      ["string", "bill:x:2030-01-01"],
      ["id not a string", { id: 42 }],
      ["empty id", { id: "" }],
      ["malformed id", { id: "nonsense" }],
      ["impossible date", { id: "bill:abc:2030-02-31" }],
      ["all false", { all: false }],
      ["all not a boolean", { all: "true" }],
      ["id and all", { id: "bill:abc:2030-01-01", all: true }],
    ];
    for (const [label, data] of bodies) {
      const res = await dismiss(request, user, data);
      expect.soft(res.status(), label).toBe(400);
      expect.soft(typeof (await res.json()).error, label).toBe("string");
    }

    const notJson = await request.post("/api/v1/notifications/dismiss", {
      headers: { ...user.authHeaders, "Content-Type": "application/json" },
      data: "{not json",
    });
    expect(notJson.status()).toBe(400);
  });

  test("both routes need a token", async ({ request }) => {
    expect((await request.get("/api/v1/notifications/bills")).status()).toBe(
      401,
    );
    const res = await request.post("/api/v1/notifications/dismiss", {
      data: { all: true },
    });
    expect(res.status()).toBe(401);
  });
});
