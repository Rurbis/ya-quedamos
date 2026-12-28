import type { Page } from "@playwright/test";
import { createPerson } from "./accounts";
import { expect, publishAfterOpening, skipEntrance, test } from "./helpers";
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
  const app = await publishAfterOpening(page);
  await page.reload();
  await expect(page.getByRole("button", { name: /Tacos/ })).toBeVisible();
  expect(app.timesOpened()).toBe(1);

  await page.getByRole("link", { name: "Gráficas" }).click();
  await expect(heading(page, "Gráficas")).toBeVisible();
  await expect(page.getByText("$480.00").first()).toBeVisible();
  expect(app.timesOpened()).toBe(2);
});

test("if reloading did not help, it says what to do, in Spanish", async ({ page }) => {
  await publishAfterOpening(page);
  await page.reload();
  // As if it had just reloaded by itself, and the file were still missing.
  await page.evaluate(() => sessionStorage.setItem("yq-reloaded-at", String(Date.now())));
  await page.getByRole("link", { name: "Gráficas" }).click();
  await expect(heading(page, "Hay una versión nueva")).toBeVisible();

  await page.getByRole("button", { name: "Recargar" }).click();
  await expect(heading(page, "Gráficas")).toBeVisible();
});

test("without a connection it says so, and goes on when it comes back", async ({
  page,
  context,
}) => {
  await publishAfterOpening(page);
  // The app asks for the other screens ahead of time: all but their files are here already.
  await page.reload({ waitUntil: "networkidle" });
  await context.setOffline(true);
  await page.getByRole("link", { name: "Gráficas" }).click();
  await expect(heading(page, "No hay conexión")).toBeVisible();

  await context.setOffline(false);
  await expect(heading(page, "Gráficas")).toBeVisible();
});

test("a mistake of ours does not leave the screen blank, nor in English", async ({ page }) => {
  await page.evaluate(() => {
    const fail = () => {
      throw new Error("A mistake of ours");
    };
    Object.defineProperty(Intl.NumberFormat.prototype, "format", { get: fail });
    Intl.NumberFormat.prototype.formatToParts = fail;
    // At once: the Plan can fail by itself before a click of the test arrives, and take the link away.
    document.querySelector<HTMLAnchorElement>('a[href$="/graficas"]')?.click();
  });
  await expect(heading(page, "Algo no salió bien")).toBeVisible();
  // The Plan may fail first, while the other screen is on its way. Reloading then stays in the Plan.
  await expect(page).toHaveURL(/\/graficas$/);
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

test.describe("when the files of a page do not arrive", () => {
  const notice = (page: Page) => page.locator("#yq-late");
  const retry = (page: Page) => notice(page).getByRole("button", { name: "Reintentar" });

  /** Holds the files of the app that match until they are let go, or only those asked for so far. */
  async function hold(page: Page, files: RegExp) {
    let letGo: () => void = () => undefined;
    let holding = true;
    const released = new Promise<void>((resolve) => (letGo = resolve));
    await page.route(files, async (route) => {
      if (holding) await released;
      await route.continue();
    });
    return { letGo, letNextOnes: () => (holding = false) };
  }

  test("a link with its styles stuck says so instead of staying white, and goes on", async ({
    page,
  }) => {
    const styles = await hold(page, /\/_next\/static\/.*\.css/);
    await page.reload({ waitUntil: "commit" });
    await expect(notice(page)).toHaveText("Cargando…");
    // Nothing of the page shows without its styles.
    await expect(page.locator("body > :not(#yq-late):visible")).toHaveCount(0);

    await expect(notice(page)).toContainText("Esto está tardando más de lo normal", {
      timeout: 10_000,
    });
    await expect(retry(page)).toBeVisible();

    styles.letGo();
    await expect(notice(page)).toBeHidden();
    await expect(page.getByRole("button", { name: /Tacos/ })).toBeVisible();
    // Styled again, and awake.
    await expect(page.locator("body")).not.toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
    await page.getByRole("link", { name: "Gráficas" }).click();
    await expect(heading(page, "Gráficas")).toBeVisible();
  });

  test("with its scripts stuck, it says so over the page and the button tries again", async ({
    page,
  }) => {
    const scripts = await hold(page, /\/_next\/static\/.*\.js/);
    await page.reload({ waitUntil: "commit" });
    await expect(page.getByText("Cargando…")).toBeVisible();
    await expect(notice(page)).toContainText("Esto está tardando más de lo normal", {
      timeout: 15_000,
    });

    // Those of this page stay stuck: if they arrived now, the notice could go before the click.
    scripts.letNextOnes();
    await retry(page).click();
    await expect(page.getByRole("button", { name: /Tacos/ })).toBeVisible();
    await expect(notice(page)).toBeHidden();
  });

  for (const kind of ["css", "js"]) {
    test(`an old copy of the page without its ${kind} reloads once, and then says so`, async ({
      page,
    }) => {
      const files = new RegExp(`/_next/static/.*\\.${kind}`);
      const opened: string[] = [];
      page.on("request", (request) => {
        if (request.isNavigationRequest()) opened.push(request.url());
      });
      await page.route(files, (route) => route.fulfill({ status: 404, body: "" }));
      await page.reload({ waitUntil: "commit" });
      await expect(notice(page)).toContainText("No pudimos cargar la página completa");
      expect(opened).toHaveLength(2);

      await page.unroute(files);
      await retry(page).click();
      await expect(page.getByRole("button", { name: /Tacos/ })).toBeVisible();
      await expect(notice(page)).toBeHidden();
    });
  }
});
