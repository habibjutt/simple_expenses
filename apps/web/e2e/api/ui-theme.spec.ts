import { test, expect, type Page } from "@playwright/test";
import { seedCookieUser } from "../fixtures/api";
import fs from "fs";
import path from "path";

// A visitor whose stored theme is dark: signed-in app pages stay light (they
// are styled light only, so token-based UI like dialogs and toasts must be
// light too); marketing and auth pages follow the stored theme.
const htmlClass = (page: Page) =>
  page.evaluate(() => document.documentElement.className);
const popoverToken = (page: Page) =>
  page.evaluate(() =>
    getComputedStyle(document.documentElement)
      .getPropertyValue("--popover")
      .trim(),
  );

test("stored dark theme: app pages are light, marketing and login are dark", async ({
  playwright,
  browser,
  baseURL,
}) => {
  const user = await seedCookieUser(playwright, baseURL, { planState: "free" });
  const storageState = await user.context.storageState();
  await user.context.dispose();

  const app = await browser.newContext({ baseURL, storageState });
  const page = await app.newPage();
  await page.addInitScript(() => localStorage.setItem("theme", "dark"));

  let lightToken = "";
  for (const path of ["/dashboard", "/transactions", "/billing"]) {
    await page.goto(path);
    await expect(page.locator("header").first()).toBeVisible();
    expect(await htmlClass(page)).not.toMatch(/\bdark\b/);
    const token = await popoverToken(page);
    lightToken ||= token;
    expect(token).toBe(lightToken);
  }

  // The same visitor on the marketing site still gets dark
  await page.goto("/");
  await expect(page.locator("html")).toHaveClass(/\bdark\b/);
  expect(await popoverToken(page)).not.toBe(lightToken);
  await app.close();

  // Login (signed out) follows the stored theme too
  const visitor = await browser.newContext({ baseURL });
  const vp = await visitor.newPage();
  await vp.addInitScript(() => localStorage.setItem("theme", "dark"));
  await vp.goto("/login");
  await expect(vp.locator("html")).toHaveClass(/\bdark\b/);

  // A stored "system" resolves to light or dark, never a "system" class
  await vp.addInitScript(() => localStorage.setItem("theme", "system"));
  await vp.goto("/login");
  expect(await htmlClass(vp)).not.toContain("system");
  await visitor.close();
});

test("the forced-light path list covers every signed-in app page", () => {
  // ThemeProvider forces light on these paths; a new folder under
  // app/(protected) that isn't listed would render half-dark for dark-theme visitors.
  const root = path.join(__dirname, "../../app/(protected)");
  const folders = (dir: string): string[] =>
    fs
      .readdirSync(dir, { withFileTypes: true })
      .filter((d) => d.isDirectory())
      .flatMap((d) =>
        d.name.startsWith("(") ? folders(path.join(dir, d.name)) : [`/${d.name}`],
      );
  const source = fs.readFileSync(
    path.join(__dirname, "../../components/ThemeProvider.tsx"),
    "utf8",
  );
  const listed = [...source.matchAll(/^\s*"(\/[a-z-]+)",$/gm)].map((m) => m[1]);
  expect(listed.sort()).toEqual(folders(root).sort());
});
