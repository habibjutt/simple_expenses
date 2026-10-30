/**
 * Transaction dates in UTC+ and UTC- time zones (NUM-3)
 *
 * The "transaction-date" project runs the browser in Asia/Dubai (UTC+4 all
 * year, no DST). There, local midnight on the 15th is still the 14th in UTC,
 * so a date the transaction modal turned into a string with toISOString() was
 * saved a day early. Each test seeds its own user, adds an expense from
 * /transactions, and reads the saved date back from GET /api/v1/transactions.
 *
 * The last describe block runs in America/Los_Angeles instead. Dates are
 * stored as UTC midnight of the day picked, which is the previous evening in
 * local time there, so the list showed every date a day early and filed a
 * transaction dated the 1st under the previous month.
 */

import { test, expect, type Locator, type Page } from "@playwright/test";
import { randomTestIp } from "./fixtures/api";

const ACCOUNT_NAME = "Date Test Account";
const CATEGORY_NAME = "Date Check";

/**
 * Seeds a signed-in user with one bank account and one expense category.
 * seed-user forwards the session cookie into the browser context, and v1
 * accepts that cookie. The unique X-Forwarded-For gives the test its own
 * bucket in proxy.ts's per-IP rate limiter.
 */
async function seedUserWithAccount(page: Page) {
  const seed = await page.request.post("/api/test-utils/seed-user");
  expect(seed.ok(), `seed-user failed: ${seed.status()}`).toBe(true);

  const headers = { "X-Forwarded-For": randomTestIp() };
  const accountRes = await page.request.post("/api/v1/bank-accounts", {
    headers,
    data: { name: ACCOUNT_NAME, initialBalance: 1000 },
  });
  expect(accountRes.status()).toBe(201);
  const { id: accountId } = (await accountRes.json()) as { id: string };

  // The modal only offers the user's own categories; one of the test's own
  // keeps it independent of the defaults every new user starts with.
  const categoryRes = await page.request.post("/api/v1/categories", {
    headers,
    data: {
      name: CATEGORY_NAME,
      color: "#22c55e",
      icon: "tag",
      type: "expense",
    },
  });
  expect(categoryRes.status()).toBe(201);

  return { accountId, headers };
}

/** Opens a FormCombobox by its current text and clicks the matching option. */
async function pickOption(page: Page, trigger: string, option: string) {
  await page.getByRole("combobox").filter({ hasText: trigger }).click();
  await page.getByRole("option", { name: option }).click();
}

/**
 * Opens the add-transaction modal from the empty state on /transactions (the
 * new user has no transactions) and fills in everything except the date.
 */
async function openExpenseForm(page: Page, name: string) {
  await page.goto("/transactions");
  await page.getByRole("button", { name: "Add Transaction" }).click();
  const dialog = page.getByRole("dialog", { name: "New Transaction" });
  await expect(dialog).toBeVisible();

  await dialog.getByLabel("Transaction amount").fill("42");
  await dialog.getByLabel("Transaction description").fill(name);
  await pickOption(page, "Select category…", CATEGORY_NAME);
  await pickOption(page, "Select account…", ACCOUNT_NAME);
  return dialog;
}

/**
 * Picks `day` of the current month in the open modal's calendar and returns it
 * as YYYY-MM-DD. The calendar opens on the current month, and its day buttons
 * carry the day's toLocaleDateString() as data-day, so build that in the
 * browser too.
 */
async function pickDayOfMonth(page: Page, dialog: Locator, day: number) {
  const picked = await page.evaluate((day) => {
    const now = new Date();
    const month = String(now.getMonth() + 1).padStart(2, "0");
    return {
      dataDay: new Date(
        now.getFullYear(),
        now.getMonth(),
        day,
      ).toLocaleDateString(),
      iso: `${now.getFullYear()}-${month}-${String(day).padStart(2, "0")}`,
    };
  }, day);
  await dialog.getByLabel("Select transaction date").click();
  await page
    .locator(`[data-slot="calendar"] button[data-day="${picked.dataDay}"]`)
    .click();
  return picked.iso;
}

/** The YYYY-MM-DD part of the saved transaction's date. */
async function savedDate(
  page: Page,
  accountId: string,
  headers: Record<string, string>,
  name: string,
) {
  const res = await page.request.get(
    `/api/v1/transactions?bankAccountId=${accountId}`,
    { headers },
  );
  expect(res.ok()).toBe(true);
  const transactions = (await res.json()) as { name: string; date: string }[];
  return transactions.find((t) => t.name === name)?.date.slice(0, 10);
}

/** Formats the UTC calendar day of an ISO date, e.g. "Thu, October 15". */
function formatDay(iso: string, options: Intl.DateTimeFormatOptions) {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-US", {
    ...options,
    timeZone: "UTC",
  });
}

/** The day heading /transactions shows above each day's rows. */
const dayHeading = (iso: string) =>
  formatDay(iso, { weekday: "short", month: "long", day: "numeric" });

/** The month the page header and month navigation show, e.g. "October 2026". */
const monthHeading = (iso: string) =>
  formatDay(iso, { month: "long", year: "numeric" });

/** The ISO date `days` after (or, if negative, before) `iso`. */
const addDays = (iso: string, days: number) =>
  new Date(Date.parse(`${iso}T00:00:00Z`) + days * 86_400_000)
    .toISOString()
    .slice(0, 10);

// Seeding plus the first compile of /transactions can take well over the 30 s
// Playwright default.
test.beforeEach(async () => {
  test.setTimeout(120_000);
});

test("a date picked in the calendar is saved as that day", async ({ page }) => {
  const { accountId, headers } = await seedUserWithAccount(page);
  const dialog = await openExpenseForm(page, "Picked the 15th");

  const fifteenth = await pickDayOfMonth(page, dialog, 15);

  await dialog.getByRole("button", { name: "Add Expense" }).click();
  await expect(dialog).not.toBeVisible({ timeout: 20_000 });

  expect(await savedDate(page, accountId, headers, "Picked the 15th")).toBe(
    fifteenth,
  );
});

test("the default date is today in local time", async ({ page }) => {
  // At 01:00 in Dubai it is still yesterday in UTC.
  const today = new Date(Date.now() + 4 * 3_600_000).toISOString().slice(0, 10);
  await page.clock.setFixedTime(new Date(`${today}T01:00:00+04:00`));

  const { accountId, headers } = await seedUserWithAccount(page);
  const dialog = await openExpenseForm(page, "Default date");

  await dialog.getByRole("button", { name: "Add Expense" }).click();
  await expect(dialog).not.toBeVisible({ timeout: 20_000 });

  expect(await savedDate(page, accountId, headers, "Default date")).toBe(today);
});

// West of Greenwich the stored UTC-midnight date is still the previous evening
// in local time (the 14th at 16:00 or 17:00 for a transaction dated the 15th),
// which is where the list used to put it. Saving was already correct here.
test.describe("in a UTC- time zone (America/Los_Angeles)", () => {
  test.use({ timezoneId: "America/Los_Angeles" });

  test("a transaction dated the 15th is listed under the 15th", async ({
    page,
  }) => {
    const { accountId, headers } = await seedUserWithAccount(page);
    const dialog = await openExpenseForm(page, "Listed on the 15th");
    const fifteenth = await pickDayOfMonth(page, dialog, 15);

    await dialog.getByRole("button", { name: "Add Expense" }).click();
    await expect(dialog).not.toBeVisible({ timeout: 20_000 });
    expect(
      await savedDate(page, accountId, headers, "Listed on the 15th"),
    ).toBe(fifteenth);

    await expect(page.getByText("Listed on the 15th")).toBeVisible();
    await expect(
      page.getByText(dayHeading(fifteenth), { exact: true }),
    ).toBeVisible();
    await expect(
      page.getByText(dayHeading(addDays(fifteenth, -1)), { exact: true }),
    ).toHaveCount(0);
  });

  test("a transaction dated the 1st is listed in that month", async ({
    page,
  }) => {
    const { accountId, headers } = await seedUserWithAccount(page);
    const dialog = await openExpenseForm(page, "Listed on the 1st");
    const first = await pickDayOfMonth(page, dialog, 1);

    await dialog.getByRole("button", { name: "Add Expense" }).click();
    await expect(dialog).not.toBeVisible({ timeout: 20_000 });
    expect(await savedDate(page, accountId, headers, "Listed on the 1st")).toBe(
      first,
    );

    // The page opens on the current month, which is the month of the 1st.
    await expect(
      page.getByRole("heading", { name: monthHeading(first) }),
    ).toBeVisible();
    await expect(page.getByText("Listed on the 1st")).toBeVisible();
    await expect(
      page.getByText(dayHeading(first), { exact: true }),
    ).toBeVisible();

    // It must not also be filed under the last evening of the month before.
    await page.getByRole("button", { name: "Prev" }).click();
    await expect(
      page.getByRole("heading", { name: monthHeading(addDays(first, -1)) }),
    ).toBeVisible();
    await expect(page.getByText("Listed on the 1st")).toHaveCount(0);
  });
});
