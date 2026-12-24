import {
  test,
  expect,
  type APIRequestContext,
  type Page,
} from "@playwright/test";
import { seedCookieUser } from "../fixtures/api";

// The web pages go through server actions, which the v1 tests don't reach.

const now = new Date();
const firstOfMonth = new Date(
  Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1),
)
  .toISOString()
  .slice(0, 10);

async function post<T>(
  context: APIRequestContext,
  path: string,
  data: unknown,
): Promise<T> {
  const res = await context.post(path, { data });
  expect(res.ok(), await res.text()).toBe(true);
  return res.json();
}

async function openEdit(page: Page, name: string) {
  await page
    .locator("div:has(svg.lucide-pencil)")
    .filter({ hasText: name })
    .last()
    .locator("button:has(svg.lucide-pencil)")
    .click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByLabel("Transaction description")).toHaveValue(name);
  return dialog;
}

test("editing on the card and account pages, and undoing a bill payment", async ({
  playwright,
  browser,
  baseURL,
}) => {
  test.slow(); // the dev server compiles each page on its first visit
  const { context } = await seedCookieUser(playwright, baseURL, {
    planState: "premium",
  });
  for (const type of ["expense", "income"]) {
    await post(context, "/api/v1/categories", {
      name: `UI ${type}`,
      color: "#f97316",
      icon: "tag",
      type,
    });
  }
  const account = await post<{ id: string }>(context, "/api/v1/bank-accounts", {
    name: "Checking",
    initialBalance: 5000,
    currency: "USD",
  });
  // Bill day 1: a purchase on the 1st is always on the bill the page opens with
  const card = await post<{ id: string }>(context, "/api/v1/credit-cards", {
    name: "Visa",
    billGenerationDate: 1,
    paymentDate: 20,
    cardLimit: 1000,
    currency: "USD",
  });
  const recurring = {
    date: firstOfMonth,
    category: "UI expense",
    isRecurring: true,
    recurringFrequency: "monthly",
  };
  const rent = await post<{ id: string }>(context, "/api/v1/transactions", {
    ...recurring,
    name: "Rent",
    amount: 100,
    bankAccountId: account.id,
  });
  const streaming = await post<{ id: string }>(
    context,
    "/api/v1/transactions",
    { ...recurring, name: "Streaming", amount: 10, creditCardId: card.id },
  );
  await post(context, "/api/v1/transactions", {
    name: "Salary",
    amount: -3000,
    date: firstOfMonth,
    category: "UI income",
    bankAccountId: account.id,
  });

  const app = await browser.newContext({
    baseURL,
    storageState: await context.storageState(),
  });
  const page = await app.newPage();

  const expectStillRepeats = async (id: string, name: string) => {
    const res = await context.get("/api/v1/transactions");
    const rows: { id: string }[] = await res.json();
    expect(rows.find((row) => row.id === id)).toMatchObject({
      name,
      isRecurring: true,
      recurringFrequency: "monthly",
    });
  };

  // Renaming a repeating transaction keeps the repeat
  await page.goto(`/bank-account/${account.id}`);
  let dialog = await openEdit(page, "Rent");
  await dialog.getByLabel("Transaction description").fill("Rent new");
  await dialog.getByRole("button", { name: "Update Transaction" }).click();
  await expect(dialog).toBeHidden();
  await expectStillRepeats(rent.id, "Rent new");

  // An income opens with its category and can be saved as it is
  dialog = await openEdit(page, "Salary");
  await expect(dialog.getByRole("combobox").first()).toHaveText("UI income");
  await dialog.getByRole("button", { name: "Update Transaction" }).click();
  await expect(dialog).toBeHidden();

  await page.goto(`/credit-card/${card.id}`);
  dialog = await openEdit(page, "Streaming");
  await dialog.getByLabel("Transaction description").fill("Streaming new");
  await dialog.getByRole("button", { name: "Update Transaction" }).click();
  await expect(dialog).toBeHidden();
  await expectStillRepeats(streaming.id, "Streaming new");

  // Pay, undo, pay again, delete
  const pay = async () => {
    await page
      .getByRole("button", { name: "Pay invoice", exact: true })
      .click();
    dialog = page.getByRole("dialog");
    await dialog.getByRole("combobox").first().click();
    await page.getByRole("option").first().click();
    await dialog.getByRole("button", { name: "Pay Invoice" }).click();
    await expect(dialog).toBeHidden();
  };
  const payButton = page.getByRole("button", {
    name: "Pay invoice",
    exact: true,
  });

  await pay();
  // With the bill paid, the page moves on to the next one
  await page.getByRole("button", { name: "Previous month" }).click();
  await expect(page.getByText("Fully Paid")).toBeVisible();
  await page.getByRole("button", { name: "Edit invoice" }).click();
  await page.getByRole("button", { name: /Mark as Unpaid/ }).click();
  await expect(payButton).toBeVisible();

  await pay();
  await page.getByRole("button", { name: "Delete invoice" }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Delete Invoice" })
    .click();
  await expect(payButton).toBeVisible();

  await app.close();
  await context.dispose();
});
