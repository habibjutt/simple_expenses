import { test, expect, type APIRequestContext } from "@playwright/test";
import { seedApiUser, type ApiUser } from "../fixtures/api";

// Categories over v1: validation (400), duplicate names (409), renaming moving
// the user's transactions and spending limits to the new name, and the usage
// counts behind the delete warning. Seeded users start with the default
// categories, so the tests use their own names.

const NEW = {
  name: "Crud Test",
  color: "#f97316",
  icon: "tag",
  type: "expense",
};

function day(): string {
  return new Date().toISOString().slice(0, 10);
}

async function post(
  request: APIRequestContext,
  user: ApiUser,
  data: Record<string, unknown>,
) {
  return request.post("/api/v1/categories", {
    headers: user.authHeaders,
    data,
  });
}

async function createCategory(
  request: APIRequestContext,
  user: ApiUser,
  overrides: Record<string, unknown> = {},
) {
  const res = await post(request, user, { ...NEW, ...overrides });
  expect(res.status(), await res.text()).toBe(201);
  return res.json();
}

async function createAccount(request: APIRequestContext, user: ApiUser) {
  const res = await request.post("/api/v1/bank-accounts", {
    headers: user.authHeaders,
    data: { name: "Checking", initialBalance: 1000 },
  });
  expect(res.status()).toBe(201);
  return res.json();
}

async function addTransaction(
  request: APIRequestContext,
  user: ApiUser,
  bankAccountId: string,
  category: string,
) {
  const res = await request.post("/api/v1/transactions", {
    headers: user.authHeaders,
    data: { name: "Lunch", amount: 10, date: day(), category, bankAccountId },
  });
  expect(res.status(), await res.text()).toBe(201);
  return res.json();
}

async function listCategories(request: APIRequestContext, user: ApiUser) {
  const res = await request.get("/api/v1/categories", {
    headers: user.authHeaders,
  });
  expect(res.status()).toBe(200);
  return (await res.json()) as { id: string; name: string }[];
}

test.describe("categories CRUD over v1", () => {
  test("POST validates the body and answers 400 with the first issue", async ({
    request,
  }) => {
    const user = await seedApiUser(request);
    const bad: [string, Record<string, unknown>, RegExp][] = [
      ["no name", { ...NEW, name: undefined }, /./],
      ["empty name", { ...NEW, name: "" }, /name is required/i],
      ["name of only tags", { ...NEW, name: "<b></b>" }, /name is required/i],
      ["name too long", { ...NEW, name: "x".repeat(101) }, /too long/i],
      ["name not a string", { ...NEW, name: 5 }, /./],
      ["bad type", { ...NEW, type: "savings" }, /type must be/i],
      ["no color", { ...NEW, color: "" }, /color is required/i],
      ["color too long", { ...NEW, color: "#".repeat(40) }, /too long/i],
      ["no icon", { ...NEW, icon: "" }, /icon is required/i],
    ];
    for (const [label, data, message] of bad) {
      const res = await post(request, user, data);
      expect.soft(res.status(), label).toBe(400);
      expect.soft((await res.json()).error, label).toMatch(message);
    }
    for (const raw of ["[]", "null", '"x"']) {
      const res = await request.post("/api/v1/categories", {
        headers: { ...user.authHeaders, "Content-Type": "application/json" },
        data: raw,
      });
      expect.soft(res.status(), `body ${raw}`).toBe(400);
    }
    const list = await listCategories(request, user);
    expect(list.some((c) => c.name === "Crud Test")).toBe(false);
  });

  test("a duplicate name is a 409, on create and on rename; Transfer is reserved", async ({
    request,
  }) => {
    const user = await seedApiUser(request);
    const first = await createCategory(request, user);
    const dup = await post(request, user, NEW);
    expect(dup.status()).toBe(409);
    expect((await dup.json()).error).toMatch(/already exists/i);
    // A default category's name is taken too
    const dupDefault = await post(request, user, { ...NEW, name: "Transfer" });
    expect(dupDefault.status()).toBe(400);

    const other = await createCategory(request, user, { name: "Crud Other" });
    const clash = await request.put(`/api/v1/categories/${other.id}`, {
      headers: user.authHeaders,
      data: { name: first.name },
    });
    expect(clash.status()).toBe(409);
    const unchanged = await listCategories(request, user);
    expect(unchanged.find((c) => c.id === other.id)?.name).toBe("Crud Other");
  });

  test("PUT validates, and 404s for another user's category", async ({
    request,
  }) => {
    const user = await seedApiUser(request);
    const stranger = await seedApiUser(request);
    const cat = await createCategory(request, user);
    for (const data of [
      { name: "" },
      { type: "nope" },
      { color: "" },
      { name: "x".repeat(101) },
    ]) {
      const res = await request.put(`/api/v1/categories/${cat.id}`, {
        headers: user.authHeaders,
        data,
      });
      expect.soft(res.status(), JSON.stringify(data)).toBe(400);
    }
    const foreign = await request.put(`/api/v1/categories/${cat.id}`, {
      headers: stranger.authHeaders,
      data: { color: "#000000" },
    });
    expect(foreign.status()).toBe(404);
    const ok = await request.put(`/api/v1/categories/${cat.id}`, {
      headers: user.authHeaders,
      data: { color: "#000000" },
    });
    expect(ok.status()).toBe(200);
    expect((await ok.json()).color).toBe("#000000");
  });

  test("GET ?type= rejects an unknown type", async ({ request }) => {
    const user = await seedApiUser(request);
    const res = await request.get("/api/v1/categories?type=bogus", {
      headers: user.authHeaders,
    });
    expect(res.status()).toBe(400);
    const ok = await request.get("/api/v1/categories?type=income", {
      headers: user.authHeaders,
    });
    expect(ok.status()).toBe(200);
  });

  test("renaming moves the user's transactions and spending limits to the new name", async ({
    request,
  }) => {
    const user = await seedApiUser(request);
    const other = await seedApiUser(request);
    const cat = await createCategory(request, user);
    const account = await createAccount(request, user);
    await addTransaction(request, user, account.id, "Crud Test");
    await addTransaction(request, user, account.id, "Crud Test");
    await createCategory(request, user, { name: "Crud Bystander" });
    await addTransaction(request, user, account.id, "Crud Bystander");

    // Another user has a category of the same name; theirs must not move
    const theirs = await createCategory(request, other);
    const theirAccount = await createAccount(request, other);
    await addTransaction(request, other, theirAccount.id, "Crud Test");

    const limit = await request.post("/api/v1/spending-limits", {
      headers: user.authHeaders,
      data: { categoryName: "Crud Test", amount: 300, month: 3, year: 2030 },
    });
    expect(limit.status()).toBe(200);
    const limitId = (await limit.json()).id;

    const usage = await request.get(`/api/v1/categories/${cat.id}`, {
      headers: user.authHeaders,
    });
    expect(usage.status()).toBe(200);
    expect(await usage.json()).toMatchObject({
      name: "Crud Test",
      transactionCount: 2,
      spendingLimitCount: 1,
    });

    const renamed = await request.put(`/api/v1/categories/${cat.id}`, {
      headers: user.authHeaders,
      data: { name: "  Crud Renamed " },
    });
    expect(renamed.status(), await renamed.text()).toBe(200);
    expect((await renamed.json()).name).toBe("Crud Renamed");

    const txs = await (
      await request.get(`/api/v1/transactions?bankAccountId=${account.id}`, {
        headers: user.authHeaders,
      })
    ).json();
    expect(txs.map((t: { category: string }) => t.category).sort()).toEqual([
      "Crud Bystander",
      "Crud Renamed",
      "Crud Renamed",
    ]);

    const limits = await (
      await request.get("/api/v1/spending-limits?month=3&year=2030", {
        headers: user.authHeaders,
      })
    ).json();
    expect(limits).toHaveLength(1);
    expect(limits[0]).toMatchObject({
      id: limitId,
      categoryName: "Crud Renamed",
    });

    const theirTxs = await (
      await request.get(
        `/api/v1/transactions?bankAccountId=${theirAccount.id}`,
        {
          headers: other.authHeaders,
        },
      )
    ).json();
    expect(theirTxs[0].category).toBe("Crud Test");
    const theirCat = (await listCategories(request, other)).find(
      (c) => c.id === theirs.id,
    );
    expect(theirCat?.name).toBe("Crud Test");
  });

  test("a rename onto a name with a leftover limit keeps the renamed category's own limit", async ({
    request,
  }) => {
    const user = await seedApiUser(request);
    const setLimit = async (categoryName: string, amount: number) => {
      const res = await request.post("/api/v1/spending-limits", {
        headers: user.authHeaders,
        data: { categoryName, amount, month: 4, year: 2030 },
      });
      expect(res.status(), await res.text()).toBe(200);
    };
    // "Crud Renamed" had a limit and was deleted: the limit is left over
    const old = await createCategory(request, user, { name: "Crud Renamed" });
    await setLimit("Crud Renamed", 250);
    const del = await request.delete(`/api/v1/categories/${old.id}`, {
      headers: user.authHeaders,
    });
    expect(del.status()).toBe(204);

    const cat = await createCategory(request, user);
    await setLimit("Crud Test", 100);
    const renamed = await request.put(`/api/v1/categories/${cat.id}`, {
      headers: user.authHeaders,
      data: { name: "Crud Renamed" },
    });
    expect(renamed.status(), await renamed.text()).toBe(200);
    const limits = await (
      await request.get("/api/v1/spending-limits?month=4&year=2030", {
        headers: user.authHeaders,
      })
    ).json();
    expect(limits).toHaveLength(1);
    expect(limits[0]).toMatchObject({
      categoryName: "Crud Renamed",
      amount: 100,
    });
  });

  test("the usage count is what the list shows: installment parents don't count", async ({
    request,
  }) => {
    const user = await seedApiUser(request);
    const cat = await createCategory(request, user);
    const card = await request.post("/api/v1/credit-cards", {
      headers: user.authHeaders,
      data: {
        name: "Card",
        billGenerationDate: 1,
        paymentDate: 10,
        cardLimit: 5000,
      },
    });
    expect(card.status(), await card.text()).toBe(201);
    const cardId = (await card.json()).id;
    const plan = await request.post("/api/v1/transactions", {
      headers: user.authHeaders,
      data: {
        name: "Laptop",
        amount: 300,
        date: day(),
        category: "Crud Test",
        creditCardId: cardId,
        installments: 3,
      },
    });
    expect(plan.status(), await plan.text()).toBe(201);
    const listed = await (
      await request.get(`/api/v1/transactions?creditCardId=${cardId}`, {
        headers: user.authHeaders,
      })
    ).json();
    const usage = await (
      await request.get(`/api/v1/categories/${cat.id}`, {
        headers: user.authHeaders,
      })
    ).json();
    expect(listed.length).toBeGreaterThan(0);
    expect(usage.transactionCount).toBe(listed.length);
  });

  test("names are unique ignoring case and invisible characters", async ({
    request,
  }) => {
    const user = await seedApiUser(request);
    const pets = await createCategory(request, user, { name: "Pets" });
    for (const name of ["pets", "PETS", "Pets\u200b", "\u200bpe\u200dts "]) {
      const res = await post(request, user, { ...NEW, name });
      expect.soft(res.status(), JSON.stringify(name)).toBe(409);
    }
    const other = await createCategory(request, user, { name: "Crud Other" });
    const clash = await request.put(`/api/v1/categories/${other.id}`, {
      headers: user.authHeaders,
      data: { name: "pEtS" },
    });
    expect(clash.status()).toBe(409);
    // A zero-width character is not stored
    const zw = await createCategory(request, user, { name: "Cro\u200bw" });
    expect(zw.name).toBe("Crow");
    // Changing only the case of its own name is allowed
    const recased = await request.put(`/api/v1/categories/${pets.id}`, {
      headers: user.authHeaders,
      data: { name: "PETS" },
    });
    expect(recased.status(), await recased.text()).toBe(200);
    expect((await recased.json()).name).toBe("PETS");
    // A name of only invisible characters is empty
    const blank = await post(request, user, { ...NEW, name: "\u200b\u200b" });
    expect(blank.status()).toBe(400);
    // Parallel creates in different cases: one wins
    const results = await Promise.all(
      ["Race", "race", "RACE", "rAcE"].map((name) =>
        post(request, user, { ...NEW, name }),
      ),
    );
    expect(results.map((r) => r.status()).sort()).toEqual([201, 409, 409, 409]);
  });

  test("Transfer: invisible characters can't dodge the reserved name; its type is fixed, its color is not", async ({
    request,
  }) => {
    const user = await seedApiUser(request);
    for (const name of ["Transfer\u200b", "tran\u200bsfer", " TRANSFER "]) {
      const res = await post(request, user, { ...NEW, name });
      expect.soft(res.status(), JSON.stringify(name)).toBe(400);
    }
    const other = await createCategory(request, user, { name: "Crud Again" });
    const onto = await request.put(`/api/v1/categories/${other.id}`, {
      headers: user.authHeaders,
      data: { name: "Transfer\u200b" },
    });
    expect(onto.status()).toBe(400);

    const transfer = (await listCategories(request, user)).find(
      (c) => c.name === "Transfer",
    ) as { id: string; type: string; color: string };
    expect(transfer.type).toBe("both");
    for (const type of ["expense", "income"]) {
      const res = await request.put(`/api/v1/categories/${transfer.id}`, {
        headers: user.authHeaders,
        data: { type },
      });
      expect.soft(res.status(), type).toBe(400);
    }
    // Sending the unchanged type along with a new color is fine
    const recolor = await request.put(`/api/v1/categories/${transfer.id}`, {
      headers: user.authHeaders,
      data: { type: "both", color: "#abcdef" },
    });
    expect(recolor.status(), await recolor.text()).toBe(200);
    const after = (await listCategories(request, user)).find(
      (c) => c.name === "Transfer",
    ) as { type: string; color: string };
    expect(after).toMatchObject({ type: "both", color: "#abcdef" });
  });

  test("deleting an in-use category keeps the transactions' name; Transfer can't be renamed or deleted", async ({
    request,
  }) => {
    const user = await seedApiUser(request);
    const cat = await createCategory(request, user);
    const account = await createAccount(request, user);
    await addTransaction(request, user, account.id, "Crud Test");

    const del = await request.delete(`/api/v1/categories/${cat.id}`, {
      headers: user.authHeaders,
    });
    expect(del.status()).toBe(204);
    const txs = await (
      await request.get(`/api/v1/transactions?bankAccountId=${account.id}`, {
        headers: user.authHeaders,
      })
    ).json();
    expect(txs[0].category).toBe("Crud Test");
    const gone = await request.delete(`/api/v1/categories/${cat.id}`, {
      headers: user.authHeaders,
    });
    expect(gone.status()).toBe(404);

    const transfer = (await listCategories(request, user)).find(
      (c) => c.name === "Transfer",
    );
    expect(transfer).toBeTruthy();
    const delTransfer = await request.delete(
      `/api/v1/categories/${transfer!.id}`,
      { headers: user.authHeaders },
    );
    expect(delTransfer.status()).toBe(400);
    const renameTransfer = await request.put(
      `/api/v1/categories/${transfer!.id}`,
      { headers: user.authHeaders, data: { name: "Moves" } },
    );
    expect(renameTransfer.status()).toBe(400);
    const recolor = await request.put(`/api/v1/categories/${transfer!.id}`, {
      headers: user.authHeaders,
      data: { color: "#123456" },
    });
    expect(recolor.status()).toBe(200);
    const renameOntoTransfer = await createCategory(request, user, {
      name: "Crud Again",
    });
    const onto = await request.put(
      `/api/v1/categories/${renameOntoTransfer.id}`,
      { headers: user.authHeaders, data: { name: "transfer" } },
    );
    expect(onto.status()).toBe(400);
  });
});
