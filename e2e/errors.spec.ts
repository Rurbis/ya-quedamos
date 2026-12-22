import type { Page } from "@playwright/test";
import { createPerson } from "./accounts";
import { expect, skipEntrance, test } from "./helpers";
import { newExpense, newPlan } from "./plans";

// What somebody sees when a screen cannot be drawn. The app stays open for days, and each new version
// takes away the files of the one before.

const heading = (page: Page, name: string) => page.getByRole("heading", { name, exact: true });

test.beforeEach(async ({ page, context }) => {
  await skipEntrance(page);
  const ana = await createPerson("Ana");
  const id = await newPlan(ana, { name: "Depa" });
  await newExpense(ana, id, { description: "Tacos", amountMinor: 48_000 });
  await ana.enter(context);
  await page.goto(`/planes/${id}`);
  await expect(page.getByRole("button", { name: /Tacos/ })).toBeVisible();
});

test("with a new version published, the app reloads by itself and goes on", async ({ page }) => {
  let isOldVersion = true;
  await page.route("**/graficas*", (route) => {
    // The reload asks for the whole page: from here on, everything is of the new version.
    if (route.request().isNavigationRequest()) isOldVersion = false;
    return route.continue();
  });
  let missing = 0;
  await page.route("**/_next/static/chunks/**", (route) => {
    if (!isOldVersion) return route.continue();
    missing += 1;
    return route.fulfill({ status: 404 });
  });

  await page.getByRole("link", { name: "Gráficas" }).click();
  await expect(heading(page, "Gráficas")).toBeVisible();
  await expect(page.getByText("$480.00").first()).toBeVisible();
  expect(missing).toBeGreaterThan(0);
  expect(isOldVersion).toBe(false);
});

test("if reloading did not help, it says what to do, in Spanish", async ({ page }) => {
  await page.evaluate(() => sessionStorage.setItem("yq-reloaded-at", String(Date.now())));
  await page.route("**/_next/static/chunks/**", (route) => route.fulfill({ status: 404 }));
  await page.getByRole("link", { name: "Gráficas" }).click();

  await expect(heading(page, "Hay una versión nueva")).toBeVisible();
  await page.unroute("**/_next/static/chunks/**");
  await page.getByRole("button", { name: "Recargar" }).click();
  await expect(heading(page, "Gráficas")).toBeVisible();
});

test("a mistake of ours does not leave the screen blank, nor in English", async ({ page }) => {
  await page.evaluate(() => {
    const fail = () => {
      throw new Error("A mistake of ours");
    };
    Object.defineProperty(Intl.NumberFormat.prototype, "format", { get: fail });
    Intl.NumberFormat.prototype.formatToParts = fail;
  });
  await page.getByRole("link", { name: "Gráficas" }).click();
  await expect(heading(page, "Algo no salió bien")).toBeVisible();
  await page.getByRole("button", { name: "Recargar" }).click();
  await expect(heading(page, "Gráficas")).toBeVisible();
});

test("not even the frame of the app failing shows the screen of Next.js", async ({ page }) => {
  // The frame puts the chosen theme on <html> as soon as it wakes up.
  await page.addInitScript(() => {
    for (const method of ["setAttribute", "removeAttribute"] as const) {
      const original = Element.prototype[method] as (...args: unknown[]) => void;
      Element.prototype[method] = function (this: Element, ...args: unknown[]) {
        if (this === document.documentElement && args[0] === "data-theme") {
          throw new Error("A mistake of ours");
        }
        original.apply(this, args);
      };
    }
  });
  await page.goto("/entrar");
  await expect(heading(page, "Algo no salió bien")).toBeVisible();
  // It has no way to the Plans, which would need the frame.
  await expect(page.getByRole("button")).toHaveText(["Recargar"]);
  await expect(page.getByRole("link")).toHaveCount(0);
});
