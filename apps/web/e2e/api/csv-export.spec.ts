import { test, expect, type APIRequestContext } from "@playwright/test";
import { seedApiUser } from "../fixtures/api";

async function create(
  request: APIRequestContext,
  path: string,
  headers: Record<string, string>,
  data: Record<string, unknown>,
) {
  const res = await request.post(path, { headers, data });
  expect(res.status(), `${path}: ${await res.text()}`).toBe(201);
  return res.json();
}

test("CSV export neutralizes formula text and writes amounts unchanged", async ({
  request,
}) => {
  const user = await seedApiUser(request, { planState: "premium" });
  const headers = user.authHeaders;
  const date = new Date().toISOString();

  const account = await create(request, "/api/v1/bank-accounts", headers, {
    name: "Main",
    initialBalance: 1000,
  });
  await create(request, "/api/v1/categories", headers, {
    name: "@Misc",
    color: "#64748b",
    icon: "Tag",
    type: "both",
  });
  await create(request, "/api/v1/transactions", headers, {
    name: "=1+1",
    amount: 12.5,
    date,
    category: "@Misc",
    bankAccountId: account.id,
  });
  await create(request, "/api/v1/transactions", headers, {
    name: "Salary",
    amount: -50.25,
    date,
    category: "@Misc",
    bankAccountId: account.id,
  });

  const res = await request.get("/api/v1/transactions/export", { headers });
  expect(res.status()).toBe(200);
  expect(res.headers()["content-type"]).toContain("text/csv");

  // No cell here contains a comma or quote, so splitting on "," is enough.
  const [header, ...rows] = (await res.text())
    .replace(/^﻿/, "")
    .split("\r\n")
    .map((line) => line.split(","));
  const cell = (row: string[] | undefined, column: string) =>
    row?.[header.indexOf(column)];
  const expense = rows.find((r) => cell(r, "Description") === "'=1+1");
  const income = rows.find((r) => cell(r, "Description") === "Salary");

  expect(rows).toHaveLength(2);
  // Text that a spreadsheet would run as a formula gets a leading quote...
  expect(expense, "formula name exported as '=1+1").toBeDefined();
  expect(cell(expense, "Category")).toBe("'@Misc");
  // ...while amounts, negative ones included, are written as plain numbers.
  expect(cell(expense, "Amount")).toBe("12.5");
  expect(cell(income, "Amount")).toBe("-50.25");
  expect(cell(income, "Type")).toBe("income");
});
