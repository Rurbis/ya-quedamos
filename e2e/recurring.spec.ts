import type { Page } from "@playwright/test";
import { nextAfterCreating, todayInMexico } from "../src/lib/recurring/schedule";
import { createPerson, type Device } from "./accounts";
import { expect, skipEntrance, test } from "./helpers";
import { callDatabase, newExpense, newPlan } from "./plans";

// SPEC-recurring.md §9. Who may do what, and the days, are tested in supabase/tests/recurring.test.sql.

test.beforeEach(async ({ page }) => {
  await skipEntrance(page);
});

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const sheet = (page: Page, name: string) => page.getByRole("dialog", { name, exact: true });

/** A Plan with the person and friends without an account. */
async function planWith(ana: Device, ...friends: string[]) {
  const id = await newPlan(ana);
  for (const name of friends) {
    await callDatabase(ana.client.rpc("add_pending_member", { plan_id: id, name }));
  }
  return id;
}

/** The recurring expenses of a Plan, as the database keeps them. */
const readRecurring = ({ client }: Device, planId: string) =>
  callDatabase(
    client
      .from("recurring_expenses")
      .select("id, description, amount_minor, frequency, anchor_on, next_on, paused_at")
      .eq("plan_id", planId)
      .order("created_at"),
  );

test("an expense can be the first of many", async ({ page, context }) => {
  const errors: string[] = [];
  page.on("pageerror", ({ message }) => errors.push(message));
  const ana = await createPerson("Ana");
  const id = await planWith(ana, "Luis");
  await ana.enter(context);
  await page.goto(`/planes/${id}`);

  await button(page, "Agregar gasto").click();
  const form = sheet(page, "Nuevo gasto");
  await form.getByLabel("Monto del gasto").fill("9000");
  await form.getByLabel("¿En qué se fue?").fill("Renta");
  const row = form.getByRole("button", { name: /No se repite/ });
  await expect(row).toContainText("Para la renta, el internet o lo que se paga seguido");
  await row.click();

  const repeat = sheet(page, "¿Se repite?");
  await expect(repeat.getByRole("radio", { name: /No se repite/ })).toBeChecked();
  await expect(repeat.getByRole("radio", { name: /Cada quincena/ })).toHaveAccessibleName(
    /Los días 15 y último de cada mes/,
  );
  await repeat.getByText("Cada mes", { exact: true }).click();
  await expect(repeat.getByRole("radio", { name: /Cada mes/ })).toBeChecked();
  await expect(
    repeat.getByText(/^Este gasto es el primero\. El siguiente se anota solo/),
  ).toBeVisible();
  await repeat.getByRole("button", { name: "Listo" }).click();
  await expect(repeat).toBeHidden();

  await expect(form.getByRole("button", { name: /Se repite cada mes/ })).toContainText(
    "El siguiente se anota solo",
  );
  await form.getByRole("button", { name: "Guardar gasto" }).click();
  await expect(form).toBeHidden();
  await expect(page.getByText("Renta · $9,000.00 · cada mes")).toBeVisible();

  // The expense saved is the first one; the next one is the first day it is due after today.
  const [expense] = await callDatabase(
    ana.client.from("expenses").select("spent_on, recurring_id").eq("plan_id", id),
  );
  const [recurring] = await readRecurring(ana, id);
  expect(recurring).toMatchObject({
    id: expense?.recurring_id,
    description: "Renta",
    amount_minor: 900_000,
    frequency: "monthly",
    anchor_on: expense?.spent_on,
    next_on: nextAfterCreating("monthly", expense?.spent_on ?? "", todayInMexico()),
    paused_at: null,
  });

  await page.goto(`/planes/${id}/actividad`);
  const line = page.getByRole("listitem").filter({ hasText: "Hiciste que «Renta» se repita" });
  await expect(line).toContainText("Cada mes");
  await expect(line).toContainText("$9,000.00");
  expect(errors).toEqual([]);
});

test("an expense repeats only when asked, and only when it is new", async ({ page, context }) => {
  const ana = await createPerson("Ana");
  const id = await planWith(ana, "Luis");
  await newExpense(ana, id, { description: "Tacos" });
  await ana.enter(context);
  await page.goto(`/planes/${id}`);

  // Changing your mind leaves a plain expense.
  await button(page, "Agregar gasto").click();
  const form = sheet(page, "Nuevo gasto");
  await form.getByLabel("Monto del gasto").fill("300");
  await form.getByLabel("¿En qué se fue?").fill("Cine");
  await form.getByRole("button", { name: /No se repite/ }).click();
  const repeat = sheet(page, "¿Se repite?");
  await repeat.getByText("Cada semana", { exact: true }).click();
  await repeat.getByText("No se repite", { exact: true }).click();
  await expect(repeat.getByText(/Este gasto es el primero/)).toBeHidden();
  await repeat.getByRole("button", { name: "Listo" }).click();
  await form.getByRole("button", { name: "Guardar gasto" }).click();
  await expect(page.getByText("Cine · $300.00", { exact: true })).toBeVisible();
  expect(await readRecurring(ana, id)).toEqual([]);

  // An expense that already exists does not become recurring.
  await page.getByRole("button", { name: /Tacos/ }).click();
  await page.getByRole("button", { name: "Editar" }).click();
  const edit = sheet(page, "Editar gasto");
  await expect(edit.getByLabel("Monto del gasto")).toHaveValue("300");
  await expect(edit.getByRole("button", { name: /No se repite/ })).toHaveCount(0);
});

test("a Plan has twenty recurring expenses at most", async ({ page, context }) => {
  const ana = await createPerson("Ana");
  const id = await planWith(ana);
  for (let turn = 1; turn <= 20; turn++) {
    await newExpense(ana, id, { description: `Cuota ${turn}`, repeats: "weekly" });
  }
  await ana.enter(context);
  await page.goto(`/planes/${id}`);

  await button(page, "Agregar gasto").click();
  const form = sheet(page, "Nuevo gasto");
  await form.getByLabel("Monto del gasto").fill("100");
  await form.getByRole("button", { name: /No se repite/ }).click();
  const repeat = sheet(page, "¿Se repite?");
  await repeat.getByText("Cada semana", { exact: true }).click();
  await repeat.getByRole("button", { name: "Listo" }).click();
  await form.getByRole("button", { name: "Guardar gasto" }).click();
  await expect(form.getByText(/Este Plan ya tiene 20 gastos recurrentes, el máximo/)).toBeVisible();
  // Nothing was saved: not even the first one.
  await expect(form).toBeVisible();
  expect(await readRecurring(ana, id)).toHaveLength(20);
});
