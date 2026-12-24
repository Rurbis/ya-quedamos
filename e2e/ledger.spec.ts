import type { Page } from "@playwright/test";
import { createPerson } from "./accounts";
import { expect, skipEntrance, test } from "./helpers";
import {
  callDatabase,
  daysAgo,
  joinPlan,
  memberIds,
  newExpense,
  newPlan,
  readExpenses,
} from "./plans";

// SPEC-ledger.md §7. Who may do what, and the math, are tested in supabase/tests/ledger.test.sql.

test.beforeEach(async ({ page }) => {
  await skipEntrance(page);
});

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const sheet = (page: Page, name: string) => page.getByRole("dialog", { name, exact: true });

/** A Plan with the person and friends without an account. */
async function planWith(ana: Awaited<ReturnType<typeof createPerson>>, ...friends: string[]) {
  const id = await newPlan(ana);
  for (const name of friends) {
    await callDatabase(ana.client.rpc("add_pending_member", { plan_id: id, name }));
  }
  return id;
}

test("somebody added a moment ago takes part in the next expense", async ({ page, context }) => {
  const ana = await createPerson("Ana");
  const id = await planWith(ana);
  await ana.enter(context);
  await page.goto(`/planes/${id}`);

  await button(page, "Invitar").click();
  const invite = page.locator("dialog[open]");
  await invite.getByRole("button", { name: /Agregar a alguien sin cuenta/ }).click();
  await invite.getByLabel("Nombre").fill("Tío Juan");
  await invite.getByRole("button", { name: "Agregar al Plan" }).click();
  await expect(invite).toBeHidden();

  await button(page, "Agregar gasto").click();
  const form = sheet(page, "Nuevo gasto");
  await form.getByLabel("Monto del gasto").fill("100");
  await form.getByRole("button", { name: "Guardar gasto" }).click();
  await expect(form).toBeHidden();
  expect(await readExpenses(ana, id)).toMatchObject([{ parts: [5_000, 5_000] }]);
});

test("an app left open since yesterday writes down the expenses of today", async ({
  page,
  context,
}) => {
  const ana = await createPerson("Ana");
  const id = await planWith(ana, "Luis");
  await ana.enter(context);
  const now = new Date();
  await page.clock.setFixedTime(new Date(now.getTime() - 24 * 60 * 60 * 1000));
  await page.goto(`/planes/${id}`);
  await expect(button(page, "Agregar gasto")).toBeVisible();

  // Overnight somebody else came in: the app hears of both things at the same time.
  await callDatabase(ana.client.rpc("add_pending_member", { plan_id: id, name: "Sofía" }));
  await page.clock.setFixedTime(now);
  await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  await expect(page.getByRole("img", { name: /Sofía/ }).first()).toBeVisible();
  await button(page, "Agregar gasto").click();
  const form = sheet(page, "Nuevo gasto");
  await form.getByLabel("Monto del gasto").fill("100");
  await form.getByRole("button", { name: "Guardar gasto" }).click();
  await expect(form).toBeHidden();
  expect(await readExpenses(ana, id)).toMatchObject([
    { spent_on: daysAgo(0), parts: [3_334, 3_333, 3_333] },
  ]);
});

test("an expense only needs its amount", async ({ page, context }) => {
  const errors: string[] = [];
  page.on("pageerror", ({ message }) => errors.push(message));
  const ana = await createPerson("Ana");
  const id = await planWith(ana, "Luis", "Sofía");
  await ana.enter(context);
  await page.goto(`/planes/${id}`);
  await expect(page.getByText("Aquí van los gastos")).toBeVisible();

  await button(page, "Agregar gasto").click();
  const form = sheet(page, "Nuevo gasto");
  await expect(form.getByLabel("Monto del gasto")).toBeFocused();
  await form.getByRole("button", { name: "Guardar gasto" }).click();
  await expect(form.getByText("Escribe cuánto fue")).toBeVisible();

  await form.getByLabel("Monto del gasto").fill("100");
  await expect(form.getByText("Pagaste tú, cada quien pone cerca de $33.33")).toBeVisible();
  await form.getByLabel("Monto del gasto").press("Enter");
  await expect(form).toBeHidden();
  await expect(page.getByText("Gasto guardado")).toBeVisible();

  // Nobody said what it was: it is named after its category.
  const row = page.getByRole("button", { name: /Otros/ });
  await expect(row).toContainText("$100.00 · Pagaste tú");
  await expect(row).toContainText("prestaste");
  await expect(row).toContainText("$66.66");
  await expect(page.getByText("Te deben")).toBeVisible();

  // The next one starts over, and the words choose the category.
  await button(page, "Agregar gasto").click();
  await expect(form.getByLabel("Monto del gasto")).toHaveValue("");
  await form.getByLabel("Monto del gasto").fill("60");
  await form.getByLabel("¿En qué se fue?").fill("Gasolina");
  await expect(form.getByRole("radio", { name: "Gasolina" })).toBeChecked();
  await form.getByText("Transporte", { exact: true }).click();
  await form.getByLabel("¿En qué se fue?").fill("Gasolina y tacos");
  await expect(form.getByRole("radio", { name: "Transporte" })).toBeChecked();
  await form.getByLabel("Fecha").fill(daysAgo(1));
  await form.getByLabel("Nota").fill("Ida y vuelta");
  await form.getByRole("button", { name: "Guardar gasto" }).click();
  await expect(form).toBeHidden();

  expect(await readExpenses(ana, id)).toMatchObject([
    { description: "Otros", amount_minor: 10_000, category: "other", spent_on: daysAgo(0) },
    {
      description: "Gasolina y tacos",
      amount_minor: 6_000,
      category: "transport",
      spent_on: daysAgo(1),
      notes: "Ida y vuelta",
    },
  ]);
  expect(errors).toEqual([]);
});

test("the four ways to split save what the screen showed", async ({ page, context }) => {
  const ana = await createPerson("Ana");
  const id = await planWith(ana, "Luis", "Sofía");
  await ana.enter(context);
  await page.goto(`/planes/${id}`);
  const form = sheet(page, "Nuevo gasto");
  const split = sheet(page, "¿Cómo se divide?");

  async function start(amount: string, description: string, method: string) {
    await button(page, "Agregar gasto").click();
    await form.getByLabel("Monto del gasto").fill(amount);
    await form.getByLabel("¿En qué se fue?").fill(description);
    await form.getByRole("button", { name: /Cambiar cómo se divide/ }).click();
    await split.getByText(method, { exact: true }).click();
  }
  async function finish() {
    await split.getByRole("button", { name: "Listo" }).click();
    await expect(split).toBeHidden();
    await form.getByRole("button", { name: "Guardar gasto" }).click();
    await expect(form).toBeHidden();
  }

  await start("100", "A", "Iguales");
  await split.getByRole("checkbox", { name: /Sofía/ }).uncheck();
  await expect(split.getByText("Entre 2 personas")).toBeVisible();
  await finish();

  await start("100", "B", "Montos");
  await split.getByLabel("Cuánto te toca a ti").fill("30");
  await split.getByLabel("Cuánto le toca a Luis").fill("80.50");
  await expect(split.getByText("Sobran $10.50")).toBeVisible();
  await split.getByLabel("Cuánto le toca a Luis").fill("60.50");
  await expect(split.getByText("Falta asignar $9.50")).toBeVisible();

  // It does not add up: the button to save leads back here.
  await split.getByRole("button", { name: "Listo" }).click();
  await expect(form.getByText("Falta asignar $9.50")).toBeVisible();
  await form.getByRole("button", { name: "Guardar gasto" }).click();
  await split.getByLabel("Cuánto le toca a Sofía").fill("9.50");
  await expect(split.getByText("Suma completa")).toBeVisible();
  await finish();

  await start("100", "C", "Por %");
  await split.getByLabel("Cuánto te toca a ti").fill("33.33");
  await split.getByLabel("Cuánto le toca a Luis").fill("33.33");
  await split.getByLabel("Cuánto le toca a Sofía").fill("33.34");
  await expect(split.getByText("Suman 100 %")).toBeVisible();
  await finish();

  await start("10", "D", "Porciones");
  await split.getByRole("button", { name: "Una porción más para ti" }).click();
  await expect(split.getByText("4 porciones entre 3 personas")).toBeVisible();
  await finish();

  const saved = await readExpenses(ana, id);
  expect(
    saved.map(({ description, split_method, parts }) => [description, split_method, parts]),
  ).toEqual([
    ["A", "equal", [5_000, 5_000]],
    ["B", "exact", [3_000, 6_050, 950]],
    ["C", "percent", [3_333, 3_333, 3_334]],
    ["D", "shares", [500, 250, 250]],
  ]);
});

test("several people pay one expense", async ({ page, context }) => {
  const ana = await createPerson("Ana");
  const id = await planWith(ana, "Luis", "Sofía");
  await ana.enter(context);
  await page.goto(`/planes/${id}`);

  await button(page, "Agregar gasto").click();
  const form = sheet(page, "Nuevo gasto");
  const payers = sheet(page, "¿Quién pagó?");
  await form.getByLabel("Monto del gasto").fill("300");
  await form.getByRole("button", { name: /Cambiar quién pagó/ }).click();
  await payers.getByText("Luis", { exact: true }).click();
  await payers.getByRole("button", { name: "Listo" }).click();
  await expect(form.getByRole("button", { name: /Pagó Luis/ })).toBeVisible();

  await form.getByRole("button", { name: /Cambiar quién pagó/ }).click();
  await payers.getByText("Varias", { exact: true }).click();
  await payers.getByLabel("Cuánto pagaste tú").fill("100");
  await expect(payers.getByText("Falta asignar $200.00")).toBeVisible();
  await payers.getByLabel("Cuánto pagó Sofía").fill("200");
  await expect(payers.getByText("Suma completa")).toBeVisible();
  await payers.getByRole("button", { name: "Listo" }).click();
  await expect(form.getByRole("button", { name: /Pagaron Sofía y tú/ })).toBeVisible();
  await form.getByRole("button", { name: "Guardar gasto" }).click();

  const row = page.getByRole("button", { name: /Otros/ });
  await expect(row).toContainText("$300.00 · Pagaron Sofía y tú");
  await expect(row).toContainText("a mano");
});

test("an expense is changed, deleted and restored, and all of it is written down", async ({
  page,
  context,
}) => {
  const ana = await createPerson("Ana");
  const id = await planWith(ana, "Luis");
  await newExpense(ana, id, { description: "Tacos", amountMinor: 30_000 });
  await ana.enter(context);
  await page.goto(`/planes/${id}`);

  await page.getByRole("button", { name: /Tacos/ }).click();
  const details = sheet(page, "Tacos");
  await expect(details.getByText("Lo registraste hoy")).toBeVisible();
  await details.getByRole("button", { name: "Editar" }).click();
  const form = sheet(page, "Editar gasto");
  await expect(form.getByLabel("Monto del gasto")).toHaveValue("300");
  await form.getByLabel("Monto del gasto").fill("350.50");
  await form.getByLabel("¿En qué se fue?").fill("Cena");
  await form.getByRole("button", { name: "Guardar cambios" }).click();
  await expect(form).toBeHidden();
  const changed = sheet(page, "Cena");
  await expect(changed.getByText("$350.50").first()).toBeVisible();

  await changed.getByRole("button", { name: "Eliminar" }).click();
  const question = page.getByRole("alertdialog", { name: "¿Eliminar este gasto?" });
  await question.getByRole("button", { name: "Eliminar" }).click();
  await expect(question).toBeHidden();
  await expect(page.getByText("Aquí van los gastos")).toBeVisible();

  await page.getByRole("link", { name: "Actividad" }).click();
  await expect(page.getByText("Eliminaste «Cena»")).toBeVisible();
  const edit = page.getByRole("listitem").filter({ hasText: "Cambiaste «Cena»" });
  await expect(edit).toContainText("Nombre: Tacos → Cena");
  await expect(edit).toContainText("Monto: $300.00 → $350.50");
  await expect(page.getByText("Agregaste «Tacos»")).toBeVisible();

  await page.getByRole("tab", { name: "Papelera" }).click();
  await page.getByRole("button", { name: /Cena/ }).click();
  await changed.getByRole("button", { name: "Restaurar" }).click();
  await expect(page.getByText("La papelera está vacía")).toBeVisible();
  await page.getByRole("link", { name: "Regresar a Viaje a la playa" }).click();
  await expect(page.getByRole("button", { name: /Cena/ })).toContainText("$175.25");
});

test("a member sees the expenses of others but only changes their own", async ({
  page,
  context,
}) => {
  const ana = await createPerson("Ana");
  const luis = await createPerson("Luis");
  const id = await newPlan(ana);
  await joinPlan(ana, luis, id);
  await newExpense(ana, id, { description: "De Ana" });
  await newExpense(luis, id, { description: "De Luis" });
  const wrong = await newExpense(ana, id, { description: "Por error" });
  await callDatabase(ana.client.rpc("delete_expense", { plan_id: id, expense_id: wrong }));
  await luis.enter(context);
  await page.goto(`/planes/${id}`);

  const theirs = page.getByRole("button", { name: /De Ana/ });
  await expect(theirs).toContainText("debes");
  await theirs.click();
  const details = sheet(page, "De Ana");
  await expect(details.getByText("Lo registró Ana hoy")).toBeVisible();
  await expect(details.getByRole("button", { name: "Editar" })).toBeHidden();
  await details.getByRole("button", { name: "Cerrar" }).click();

  await page.getByRole("button", { name: /De Luis/ }).click();
  await expect(sheet(page, "De Luis").getByRole("button", { name: "Editar" })).toBeVisible();

  await page.goto(`/planes/${id}/actividad`);
  await page.getByRole("tab", { name: "Papelera" }).click();
  await page.getByRole("button", { name: /Por error/ }).click();
  await expect(sheet(page, "Por error").getByText("Lo eliminó Ana hoy")).toBeVisible();
  await expect(button(page, "Restaurar")).toBeHidden();
});

test("the second of two people editing at once does not erase the first", async ({
  page,
  context,
}) => {
  const ana = await createPerson("Ana");
  const id = await planWith(ana, "Luis");
  const expense = await newExpense(ana, id, { description: "Tacos" });
  await ana.enter(context);
  await page.goto(`/planes/${id}`);
  await page.getByRole("button", { name: /Tacos/ }).click();
  await button(page, "Editar").click();
  const form = sheet(page, "Editar gasto");
  await form.getByLabel("¿En qué se fue?").fill("Tacos al pastor");

  // Meanwhile, from another phone.
  const everybody = await memberIds(ana, id);
  await callDatabase(
    ana.client.rpc("update_expense", {
      plan_id: id,
      expense_id: expense,
      version: 1,
      description: "Cena",
      amount_minor: 50_000,
      spent_on: daysAgo(0),
      category: "food",
      split_method: "equal",
      payers: [{ member_id: everybody[0] ?? "", amount_minor: 50_000 }],
      split: everybody.map((member_id) => ({ member_id, value: 1 })),
    }),
  );
  // Her screen hears of it behind the form, which still counts from what she started to change.
  await expect(page.getByText("Cena").first()).toBeAttached();
  await form.getByRole("button", { name: "Guardar cambios" }).click();
  await expect(form.getByRole("alert")).toContainText("cambió");
  expect(await readExpenses(ana, id)).toMatchObject([{ description: "Cena" }]);

  await form.getByRole("button", { name: "Cerrar" }).click();
  await button(page, "Editar").click();
  await expect(form.getByLabel("¿En qué se fue?")).toHaveValue("Cena");
});

test("the plus button of the list asks which Plan it is for", async ({ page, context }) => {
  const ana = await createPerson("Ana");
  await newPlan(ana, { name: "Depa", emoji: "🏠" });
  await newPlan(ana, { name: "Oaxaca" });
  await ana.enter(context);
  await page.goto("/planes");

  await button(page, "Agregar").click();
  await button(page, "Agregar gasto").click();
  await sheet(page, "¿En qué Plan?").getByRole("button", { name: /Depa/ }).click();
  const form = sheet(page, "Nuevo gasto");
  await form.getByLabel("Monto del gasto").fill("45");
  await form.getByLabel("¿En qué se fue?").fill("Papel de baño");
  await form.getByRole("button", { name: "Guardar gasto" }).click();

  await expect(page.getByRole("heading", { level: 1, name: "Depa" })).toBeVisible();
  await expect(page.getByRole("button", { name: /Papel de baño/ })).toBeVisible();
});

test("an archived Plan shows its expenses without changing them", async ({ page, context }) => {
  const ana = await createPerson("Ana");
  const id = await newPlan(ana);
  await newExpense(ana, id, { description: "Tacos" });
  await callDatabase(ana.client.rpc("archive_plan", { plan_id: id }));
  await ana.enter(context);
  await page.goto(`/planes/${id}`);

  await page.getByRole("button", { name: /Tacos/ }).click();
  await expect(sheet(page, "Tacos").getByText("Lo registraste hoy")).toBeVisible();
  await expect(button(page, "Editar")).toBeHidden();
  await sheet(page, "Tacos").getByRole("button", { name: "Cerrar" }).click();
  await expect(button(page, "Agregar gasto")).toBeHidden();
});
