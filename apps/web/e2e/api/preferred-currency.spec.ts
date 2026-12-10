import { test, expect } from "@playwright/test";
import { seedCookieUser } from "../fixtures/api";

// Drives a page the dev server may still have to compile
test.setTimeout(90_000);

// A user who picks PKR sees PKR, not the AED default: new cards and accounts
// created without a currency, and the amount in the transaction form.

test("a PKR user gets PKR for new cards, accounts and the transaction form", async ({
  page,
  playwright,
  baseURL,
}) => {
  const user = await seedCookieUser(playwright, baseURL);
  try {
    const headers = { Authorization: `Bearer ${user.token}` };
    const post = async (path: string, data: Record<string, unknown>) => {
      const res = await user.context.post(path, { headers, data });
      expect(res.ok(), await res.text()).toBe(true);
      return res.json();
    };
    const put = await user.context.put("/api/v1/auth/currency", {
      headers,
      data: { currency: "PKR" },
    });
    expect(put.ok(), await put.text()).toBe(true);

    const account = await post("/api/v1/bank-accounts", {
      name: "Meezan",
      initialBalance: 5000,
    });
    expect(account.currency).toBe("PKR");
    const card = await post("/api/v1/credit-cards", {
      name: "HBL Visa",
      billGenerationDate: 1,
      paymentDate: 20,
      cardLimit: 100000,
    });
    expect(card.currency).toBe("PKR");

    await page
      .context()
      .addCookies((await user.context.storageState()).cookies);
    await page.goto("/transactions");
    await page.getByRole("button", { name: "Add Transaction" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByText("PKR", { exact: true })).toBeVisible();
    await expect(dialog.getByText("AED", { exact: true })).toHaveCount(0);
  } finally {
    await user.context.dispose();
  }
});
