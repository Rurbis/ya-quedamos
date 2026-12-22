import type { Page } from "@playwright/test";
import { createPerson } from "./accounts";
import { expect, skipEntrance, test } from "./helpers";
import { joinPlan, newExpense, newPlan } from "./plans";

// SPEC-notifications.md §9. Who receives what is tested in supabase/tests/notifications.test.sql.

test.beforeEach(async ({ page }) => {
  await skipEntrance(page);
});

/** Waits until the choices in Ajustes reach the database. */
const saved = (page: Page) =>
  page.waitForResponse(
    (response) => response.url().endsWith("/rpc/save_notification_settings") && response.ok(),
  );

const avisos = (page: Page) =>
  page.getByRole("navigation", { name: "Principal" }).getByRole("link", { name: /^Avisos/ });

test("the bell lights up by itself and leads to what happened", async ({ page, context }) => {
  const errors: string[] = [];
  page.on("pageerror", ({ message }) => errors.push(message));
  const ana = await createPerson("Ana");
  const luis = await createPerson("Luis");
  const id = await newPlan(ana, { name: "Depa" });
  await joinPlan(ana, luis, id);

  await luis.enter(context);
  await page.goto("/planes");
  await expect(page.getByRole("heading", { name: "Planes" })).toBeVisible();
  await expect(avisos(page)).toHaveAccessibleName("Avisos");

  // Ana adds one from her phone: Luis sees it without reloading.
  await newExpense(ana, id, { description: "Tacos", amountMinor: 48_000 });
  await expect(avisos(page)).toHaveAccessibleName("Avisos, 1 nuevo");
  await expect(avisos(page).locator("[data-count]")).toHaveAttribute("data-count", "1");

  await avisos(page).click();
  await expect(page.getByRole("heading", { name: "Avisos" })).toBeVisible();
  const notice = page.getByRole("link", { name: /Ana agregó «Tacos»/ });
  await expect(notice).toContainText("$480.00");
  await expect(notice).toContainText("Depa");
  await expect(notice).toContainText("Nuevo:");
  // Opening Avisos reads them, and the mark stays while the screen is open.
  await expect(avisos(page)).toHaveAccessibleName("Avisos");
  await expect(notice).toContainText("Nuevo:");

  // A second one arrives while the screen is open.
  await newExpense(ana, id, { description: "Pizza", amountMinor: 32_000 });
  await expect(page.getByRole("link", { name: /Ana agregó «Pizza»/ })).toBeVisible();
  await expect(avisos(page)).toHaveAccessibleName("Avisos");

  await notice.click();
  const details = page.getByRole("dialog", { name: "Tacos" });
  await expect(details).toBeVisible();
  await expect(details).toContainText("$480.00");
  await details.getByRole("button", { name: "Cerrar" }).click();
  await expect(details).toBeHidden();

  await page.goto("/notificaciones");
  await expect(page.getByRole("link", { name: /Ana agregó «Tacos»/ })).not.toContainText("Nuevo:");
  expect(errors).toEqual([]);
});

test("with nothing yet, it says what will arrive", async ({ page, context }) => {
  const sofia = await createPerson("Sofía");
  await sofia.enter(context);
  await page.goto("/notificaciones");
  await expect(page.getByText("No tienes avisos", { exact: true })).toBeVisible();
  await expect(page.getByText(/agregue un gasto, te pague o te recuerde un pago/)).toBeVisible();
  await expect(page.getByRole("link", { name: "Elegir qué avisos recibo" })).toHaveAttribute(
    "href",
    "/ajustes#avisos",
  );
});

test("whoever does something does not hear of it", async ({ page, context }) => {
  const ana = await createPerson("Ana");
  const id = await newPlan(ana, { name: "Solo" });
  await newExpense(ana, id, { description: "Café" });
  await ana.enter(context);
  await page.goto("/notificaciones");
  await expect(page.getByText("No tienes avisos", { exact: true })).toBeVisible();
  await expect(avisos(page)).toHaveAccessibleName("Avisos");
});

test("turning a group off in the app stops it there", async ({ page, context }) => {
  const ana = await createPerson("Ana");
  const luis = await createPerson("Luis");
  const id = await newPlan(ana, { name: "Depa" });
  await joinPlan(ana, luis, id);

  await luis.enter(context);
  await page.goto("/notificaciones");
  await page.getByRole("link", { name: "Elegir qué avisos recibo" }).click();
  await expect(page).toHaveURL(/\/ajustes#avisos$/);
  const inApp = page.getByRole("group", { name: "En la app" });
  const expenses = inApp.getByRole("switch", { name: "Gastos nuevos" });
  await expect(expenses).toBeInViewport();
  await expect(expenses).toBeChecked();
  await expect(
    page
      .getByRole("group", { name: "Como notificación" })
      .getByRole("switch", { name: "Gastos nuevos" }),
  ).toBeChecked();

  // It saves at once, and stays off after reloading.
  await Promise.all([saved(page), expenses.click()]);
  await expect(expenses).not.toBeChecked();
  await page.reload();
  await expect(expenses).not.toBeChecked();
  await expect(inApp.getByRole("switch", { name: "Pagos" })).toBeChecked();

  await newExpense(ana, id, { description: "Tacos" });
  await Promise.all([saved(page), expenses.click()]);
  await expect(expenses).toBeChecked();
  await newExpense(ana, id, { description: "Pizza" });

  await avisos(page).click();
  await expect(page.getByRole("link", { name: /Ana agregó «Pizza»/ })).toBeVisible();
  await expect(page.getByRole("link", { name: /Ana agregó «Tacos»/ })).toHaveCount(0);
});
