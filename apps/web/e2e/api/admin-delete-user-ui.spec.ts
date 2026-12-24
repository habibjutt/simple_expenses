import { test, expect } from "@playwright/test";
import { randomTestIp, seedApiUser, seedCookieUser } from "../fixtures/api";

// Deleting a user must cancel their Stripe subscription first, and an admin
// can't delete, ban or demote themselves (app/api/admin-action.ts).

test("a user stays when Stripe can't cancel, and admins can't target themselves", async ({
  playwright,
  browser,
  request,
  baseURL,
}) => {
  test.slow(); // the dev server compiles the page on its first visit
  const { context, ...admin } = await seedCookieUser(playwright, baseURL, {
    role: "admin",
  });
  const user = await seedApiUser(request);

  const app = await browser.newContext({
    baseURL,
    storageState: await context.storageState(),
  });
  const page = await app.newPage();
  page.on("dialog", (dialog) => dialog.accept());
  const row = (email: string) =>
    page.getByRole("row").filter({ hasText: email });
  const deleteUser = async () => {
    await row(user.email).getByRole("button", { name: "Actions" }).click();
    await page.getByRole("menuitem", { name: "Delete User" }).click();
  };

  await page.goto(`/admin/users?search=${admin.email}`);
  await expect(row(admin.email).getByRole("checkbox")).toBeDisabled();
  await expect(row(admin.email).getByRole("button")).toHaveCount(0);

  await page.goto(`/admin/users?search=${user.email}`);

  // The page offers no way to pick yourself, so send the admin's id by hand
  await page.route("**/admin/users*", (route) => {
    const body = route.request().postData();
    return route.continue(
      body ? { postData: body.replace(user.userId, admin.userId) } : {},
    );
  });
  await deleteUser();
  await expect(
    page.getByText("You can't do this to your own account."),
  ).toBeVisible();
  await page.unroute("**/admin/users*");

  // Needs a key that Stripe refuses: a working one says the subscription is
  // already gone, and the delete then goes through.
  if (/dummy|unused/.test(process.env.STRIPE_SECRET_KEY ?? "")) {
    const set = await request.post("/api/test-utils/user-subscription", {
      data: { userId: user.userId, set: { stripeSubscriptionId: "sub_e2e" } },
      headers: { "X-Forwarded-For": randomTestIp() },
    });
    expect(set.ok(), await set.text()).toBe(true);

    const own = await request.delete("/api/v1/user", {
      headers: user.authHeaders,
      data: { password: user.password },
    });
    expect(own.status()).toBe(400);
    expect((await own.json()).error).toContain("couldn't cancel");

    await deleteUser();
    await expect(page.getByText("the account was not deleted")).toBeVisible();
    await page.reload();
    await expect(row(user.email)).toBeVisible();

    await request.post("/api/test-utils/user-subscription", {
      data: { userId: user.userId, set: { stripeSubscriptionId: null } },
      headers: { "X-Forwarded-For": randomTestIp() },
    });
  }

  await deleteUser();
  await expect(page.getByText("User deleted")).toBeVisible();
  await expect(row(user.email)).toHaveCount(0);

  await app.close();
  await context.dispose();
});
