import { test, expect, type APIRequestContext } from "@playwright/test";
import { seedApiUser, type ApiUser } from "../fixtures/api";
import { DEFAULT_CATEGORIES } from "../../lib/category-data";

// Every new user starts with the web app's default categories (MOB-1), so
// someone who only uses the mobile app can record a transaction straight away.
// A Better Auth hook in lib/auth.ts seeds them, whichever way the user is
// created. seed-user creates its users with Better Auth's admin createUser,
// which runs that hook.
//
// None of these tests signs a user up through /api/v1/auth/signup: a real
// sign-up sends a verification email (see auth-rate-limit.spec.ts), and a test
// can't stub lib/email in the server it calls. Email and GitHub/Google sign-up
// create the user through the same Better Auth call as createUser, so they run
// the same hook.

interface Category {
  id: string;
  name: string;
  icon: string;
  color: string;
  type: string;
}

/** What a default category is made of, without the ids and timestamps a stored one has. */
function fields({ name, icon, color, type }: Omit<Category, "id">) {
  return { name, icon, color, type };
}

function byName(a: { name: string }, b: { name: string }) {
  return a.name.localeCompare(b.name);
}

async function listCategories(
  request: APIRequestContext,
  user: ApiUser,
): Promise<Category[]> {
  const res = await request.get("/api/v1/categories", {
    headers: user.authHeaders,
  });
  expect(res.status()).toBe(200);
  return res.json();
}

function seedCategories(request: APIRequestContext, user: ApiUser) {
  return request.post("/api/v1/categories/seed", { headers: user.authHeaders });
}

async function deleteCategories(
  request: APIRequestContext,
  user: ApiUser,
  categories: Category[],
) {
  const responses = await Promise.all(
    categories.map(({ id }) =>
      request.delete(`/api/v1/categories/${id}`, { headers: user.authHeaders }),
    ),
  );
  for (const res of responses) expect(res.status()).toBe(204);
}

function expectDefaults(categories: Category[]) {
  expect(categories.map(fields).sort(byName)).toEqual(
    DEFAULT_CATEGORIES.map(fields).sort(byName),
  );
}

test("a new user starts with the web app's default categories, Transfer included", async ({
  request,
}) => {
  const user = await seedApiUser(request);

  const categories = await listCategories(request, user);

  expectDefaults(categories);
  expect(categories.find(({ name }) => name === "Transfer")).toMatchObject({
    type: "both",
  });
});

test("a new user can record an expense and an income without creating a category", async ({
  request,
}) => {
  const user = await seedApiUser(request);
  const headers = user.authHeaders;
  const accountRes = await request.post("/api/v1/bank-accounts", {
    headers,
    data: { name: "Main", initialBalance: 1000 },
  });
  expect(accountRes.status()).toBe(201);
  const { id: bankAccountId } = await accountRes.json();

  // An income has a negative amount in v1.
  for (const [name, amount, category] of [
    ["Lunch", 25, "Food & Dining"],
    ["Pay day", -500, "Salary"],
  ] as const) {
    const res = await request.post("/api/v1/transactions", {
      headers,
      data: {
        name,
        amount,
        date: new Date().toISOString(),
        category,
        bankAccountId,
      },
    });
    expect(res.status(), `${category}: ${await res.text()}`).toBe(201);
  }
});

test("POST /categories/seed does nothing for a user who has categories", async ({
  request,
}) => {
  const user = await seedApiUser(request);
  const before = await listCategories(request, user);

  const res = await seedCategories(request, user);

  expect(res.status()).toBe(200);
  expect(await res.json()).toEqual({ seeded: 0 });
  // Same rows (same ids), not deleted and re-created, and no duplicates.
  expect(await listCategories(request, user)).toEqual(before);
});

test("POST /categories/seed restores the defaults only for a user with no categories", async ({
  request,
}) => {
  const user = await seedApiUser(request);
  // "Transfer" can't be deleted, so it stays, and doesn't count as having one
  const all = await listCategories(request, user);
  const transfer = all.find(({ name }) => name === "Transfer")!;
  const [first, ...rest] = all.filter(({ name }) => name !== "Transfer");

  // A single category left is enough for it to do nothing...
  await deleteCategories(request, user, rest);
  expect(await (await seedCategories(request, user)).json()).toEqual({
    seeded: 0,
  });
  expect((await listCategories(request, user)).sort(byName)).toEqual(
    [first, transfer].sort(byName),
  );

  // ...but with none left (but Transfer) it creates the rest of the defaults, once.
  await deleteCategories(request, user, [first]);
  expect(await listCategories(request, user)).toEqual([transfer]);
  const res = await seedCategories(request, user);
  expect(res.status()).toBe(200);
  expect(await res.json()).toEqual({ seeded: DEFAULT_CATEGORIES.length - 1 });
  expectDefaults(await listCategories(request, user));

  expect(await (await seedCategories(request, user)).json()).toEqual({
    seeded: 0,
  });
  expect(await listCategories(request, user)).toHaveLength(
    DEFAULT_CATEGORIES.length,
  );
});
