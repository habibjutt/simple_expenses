import { test, expect } from "@playwright/test";
import { seedCookieUser } from "../fixtures/api";

// Drives a page the dev server may still have to compile
test.setTimeout(90_000);

// Reset account (Settings > Danger Zone): asks for the password, then wipes the
// user's data but keeps the account and restores the default categories.

test("reset needs the password, wipes the data and keeps the account", async ({
  page,
  playwright,
  baseURL,
}) => {
  const user = await seedCookieUser(playwright, baseURL, {
    transactionsThisMonth: 3,
  });
  try {
    const auth = { Authorization: `Bearer ${user.token}` };
    const count = async (path: string) => {
      const res = await user.context.get(path, { headers: auth });
      expect(res.ok(), await res.text()).toBe(true);
      const body = await res.json();
      return (Array.isArray(body) ? body : body.data ?? body.items).length;
    };
    // A custom category, to see it go and the defaults come back
    const cat = await user.context.post("/api/v1/categories", {
      headers: auth,
      data: { name: "Reset me", color: "#f97316", icon: "tag", type: "expense" },
    });
    expect(cat.ok(), await cat.text()).toBe(true);
    expect(await count("/api/v1/bank-accounts")).toBeGreaterThan(0);
    const defaultCategories = (await count("/api/v1/categories")) - 1;

    await page
      .context()
      .addCookies((await user.context.storageState()).cookies);
    await page.goto("/settings");
    await page.getByRole("button", { name: "Reset Account" }).click();
    const dialog = page.getByRole("dialog");
    const password = dialog.getByLabel("Password");

    await password.fill("not-the-password");
    await dialog.getByRole("button", { name: "Reset Account" }).click();
    await expect(dialog.getByText("Password is incorrect")).toBeVisible();
    expect(await count("/api/v1/bank-accounts")).toBeGreaterThan(0);

    await password.fill(user.password);
    await dialog.getByRole("button", { name: "Reset Account" }).click();
    await expect(page.getByText("Your account has been reset.")).toBeVisible();

    expect(await count("/api/v1/bank-accounts")).toBe(0);
    expect(await count("/api/v1/credit-cards")).toBe(0);
    const categories = await (
      await user.context.get("/api/v1/categories", { headers: auth })
    ).json();
    const names = (Array.isArray(categories) ? categories : categories.data).map(
      (c: { name: string }) => c.name,
    );
    expect(names).not.toContain("Reset me");
    expect(names.length).toBeGreaterThanOrEqual(defaultCategories);
    // Still signed in: the account was kept
    expect(
      (await user.context.get("/api/v1/auth/me", { headers: auth })).status(),
    ).toBe(200);
  } finally {
    await user.context.dispose();
  }
});
