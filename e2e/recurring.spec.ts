import { randomUUID } from "node:crypto";
import type { Page } from "@playwright/test";
import { readDailySettings, removePhotos, runDailyTasks } from "../src/lib/daily/daily-task";
import {
  addDays,
  firstOnOrAfter,
  nextAfterCreating,
  nextOccurrence,
  todayInMexico,
} from "../src/lib/recurring/schedule";
import { createPerson, type Device } from "./accounts";
import { asOwner } from "./database";
import { expect, skipEntrance, test } from "./helpers";
import { callDatabase, joinPlan, memberIds, newExpense, newPlan } from "./plans";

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

test("the second of two people changing it at once does not erase the first", async ({
  page,
  context,
}) => {
  const ana = await createPerson("Ana");
  const id = await planWith(ana, "Luis");
  await newExpense(ana, id, { description: "Internet", repeats: "monthly" });
  await ana.enter(context);
  await page.goto(`/planes/${id}/ajustes`);
  await page.getByRole("button", { name: /Internet/ }).click();
  await button(page, "Editar").click();
  const form = page.getByRole("dialog", { name: /^Editar/ });
  await form.getByLabel("¿En qué se fue?").fill("Internet y tele");

  // Meanwhile, from another phone.
  const [recurring] = await readRecurring(ana, id);
  const everybody = await memberIds(ana, id);
  await callDatabase(
    ana.client.rpc("update_recurring_expense", {
      plan_id: id,
      recurring_id: recurring?.id ?? "",
      version: 1,
      description: "Fibra",
      amount_minor: 50_000,
      frequency: "monthly",
      next_on: recurring?.next_on ?? "",
      category: "services",
      split_method: "equal",
      payers: [{ member_id: everybody[0] ?? "", amount_minor: 50_000 }],
      split: everybody.map((member_id) => ({ member_id, value: 1 })),
    }),
  );
  await expect(page.getByText("Fibra").first()).toBeAttached();
  await form.getByRole("button", { name: "Guardar cambios" }).click();
  await expect(form.getByRole("alert")).toContainText("cambió");
  expect(await readRecurring(ana, id)).toMatchObject([{ description: "Fibra" }]);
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

test("whoever made one pauses, resumes, changes and deletes it", async ({ page, context }) => {
  const ana = await createPerson("Ana");
  const id = await planWith(ana, "Luis");
  const first = await newExpense(ana, id, {
    description: "Renta",
    amountMinor: 900_000,
    category: "rent",
    repeats: "monthly",
  });
  await newExpense(ana, id, { description: "Internet", amountMinor: 60_000, repeats: "weekly" });
  await ana.enter(context);
  await page.goto(`/planes/${id}/ajustes`);

  const section = page.getByRole("region", { name: "Gastos recurrentes" });
  await expect(section.getByText(/^2 de 20\./)).toBeVisible();
  const row = section.getByRole("button", { name: /Renta/ });
  await expect(row).toContainText("Cada mes · toca");
  await expect(row).toContainText("$9,000.00");
  await row.click();
  const details = sheet(page, "Renta");
  await expect(details.getByText("Pagaste tú")).toBeVisible();
  await expect(details.getByText("Lo creaste hoy")).toBeVisible();

  // Pausing it stops it; resuming it starts from the next day after today.
  await details.getByRole("button", { name: "Pausar" }).click();
  await expect(page.getByText("Gasto recurrente en pausa")).toBeVisible();
  await expect(details.getByText("En pausa. No se anota hasta que se reanude.")).toBeVisible();
  await expect(row).toContainText("En pausa");
  expect((await readRecurring(ana, id))[0]?.paused_at).not.toBeNull();
  await details.getByRole("button", { name: "Reanudar" }).click();
  await expect(page.getByText("Gasto recurrente reanudado")).toBeVisible();
  const [resumed] = await readRecurring(ana, id);
  expect(resumed).toMatchObject({
    paused_at: null,
    next_on: nextOccurrence("monthly", resumed?.anchor_on ?? "", todayInMexico()),
  });

  // Changing it changes the ones still to come, from the day chosen.
  await details.getByRole("button", { name: "Editar" }).click();
  const form = sheet(page, "Editar gasto recurrente");
  await expect(form.getByLabel("Monto del gasto")).toHaveValue("9000");
  await expect(form.getByLabel("Siguiente vez")).toHaveValue(resumed?.next_on ?? "");
  await expect(form.getByLabel("Fecha")).toHaveCount(0);
  await expect(form.getByRole("button", { name: /foto del ticket/ })).toHaveCount(0);
  await expect(form.getByRole("button", { name: /No se repite/ })).toHaveCount(0);
  await form.getByLabel("Siguiente vez").fill(todayInMexico());
  await form.getByRole("button", { name: "Guardar cambios" }).click();
  await expect(form.getByText("Elige un día después de hoy, dentro del próximo año")).toBeVisible();

  const chosen = addDays(todayInMexico(), 10);
  await form.getByLabel("Monto del gasto").fill("9500");
  await form.getByText("Quincena", { exact: true }).click();
  await form.getByLabel("Siguiente vez").fill(chosen);
  await form.getByRole("button", { name: "Guardar cambios" }).click();
  await expect(form).toBeHidden();
  await expect(page.getByText("Renta · $9,500.00 · cada quincena")).toBeVisible();
  expect((await readRecurring(ana, id))[0]).toMatchObject({
    amount_minor: 950_000,
    frequency: "fortnightly",
    anchor_on: chosen,
    next_on: firstOnOrAfter("fortnightly", chosen),
  });
  const [saved] = await callDatabase(
    ana.client.from("expenses").select("amount_minor").eq("id", first),
  );
  expect(saved?.amount_minor).toBe(900_000);

  // Deleting it leaves the expenses it already wrote down.
  await details.getByRole("button", { name: "Eliminar" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Eliminar" }).click();
  await expect(page.getByText("Gasto recurrente eliminado")).toBeVisible();
  await expect(details).toBeHidden();
  await expect(section.getByRole("button", { name: /Renta/ })).toHaveCount(0);
  expect(await readRecurring(ana, id)).toHaveLength(1);
  const [kept] = await callDatabase(
    ana.client.from("expenses").select("recurring_id").eq("id", first),
  );
  expect(kept).toEqual({ recurring_id: null });
});

test("the others see them, without the buttons, and why", async ({ page, context }) => {
  const ana = await createPerson("Ana");
  const luis = await createPerson("Luis");
  const id = await newPlan(ana);
  await joinPlan(ana, luis, id);
  await newExpense(ana, id, { description: "Renta", amountMinor: 900_000, repeats: "monthly" });
  await luis.enter(context);
  await page.goto(`/planes/${id}/ajustes`);

  await page
    .getByRole("region", { name: "Gastos recurrentes" })
    .getByRole("button", { name: /Renta/ })
    .click();
  const details = sheet(page, "Renta");
  await expect(details.getByText("Pagó Ana")).toBeVisible();
  await expect(
    details.getByText("Solo Ana, que lo creó, o un admin lo puede cambiar."),
  ).toBeVisible();
  await expect(details.getByRole("button", { name: "Editar" })).toHaveCount(0);
  await expect(details.getByRole("button", { name: "Pausar" })).toHaveCount(0);
});

test("an expense that repeats leads to where it is changed", async ({ page, context }) => {
  const ana = await createPerson("Ana");
  const id = await planWith(ana, "Luis");
  await ana.enter(context);
  await page.goto(`/planes/${id}/ajustes`);
  const section = page.getByRole("region", { name: "Gastos recurrentes" });
  await expect(section.getByText("Ninguno todavía")).toBeVisible();
  await expect(section.getByText(/toca «No se repite» y elige cada cuándo/)).toBeVisible();

  await newExpense(ana, id, { description: "Renta", amountMinor: 900_000, repeats: "monthly" });
  await page.goto(`/planes/${id}`);
  await page.getByRole("button", { name: /Renta/ }).click();
  const link = page.getByRole("link", { name: /Se repite cada mes/ });
  await expect(link).toContainText("Cada mes · toca");
  await link.click();
  await expect(page).toHaveURL(new RegExp(`/planes/${id}/ajustes#recurrentes$`));
  await expect(section.getByRole("button", { name: /Renta/ })).toBeInViewport();
});

/** Days only go by for real: nobody may move one back, not even the secret key. The tests do it as owner. */
const travelInTime = asOwner;

const dailySettings = () =>
  readDailySettings({
    SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    SUPABASE_SECRET_KEY: process.env.SUPABASE_SECRET_KEY,
  });

test("the daily task writes down what is due, with the day it was due", async ({
  page,
  context,
}) => {
  const ana = await createPerson("Ana");
  const id = await planWith(ana, "Luis");
  const today = todayInMexico();
  await newExpense(ana, id, {
    description: "Internet",
    amountMinor: 60_000,
    category: "services",
    spentOn: addDays(today, -14),
    repeats: "weekly",
  });
  const [recurring] = await readRecurring(ana, id);
  // It began two weeks ago, and the daily task has not run since.
  travelInTime(
    `update public.recurring_expenses set next_on = '${addDays(today, -7)}' where id = '${recurring?.id}'`,
  );

  await runDailyTasks(dailySettings());
  const written = await callDatabase(
    ana.client
      .from("expenses")
      .select("spent_on, amount_minor")
      .eq("recurring_id", recurring?.id ?? "")
      .order("spent_on"),
  );
  expect(written).toEqual(
    [addDays(today, -14), addDays(today, -7), today].map((day) => ({
      spent_on: day,
      amount_minor: 60_000,
    })),
  );
  expect((await readRecurring(ana, id))[0]?.next_on).toBe(addDays(today, 7));

  // Running it again writes nothing more.
  await runDailyTasks(dailySettings());
  expect(
    await callDatabase(
      ana.client
        .from("expenses")
        .select("id")
        .eq("recurring_id", recurring?.id ?? ""),
    ),
  ).toHaveLength(3);

  await ana.enter(context);
  await page.goto(`/planes/${id}/actividad`);
  await expect(
    page.getByRole("listitem").filter({ hasText: "«Internet» se anotó solo" }),
  ).toHaveCount(2);
});

test("the daily task deletes photos with the secret key", async () => {
  const ana = await createPerson("Ana");
  const id = await newPlan(ana);
  const path = `${id}/${randomUUID()}.jpg`;
  await callDatabase(
    ana.client.storage
      .from("receipts")
      .upload(path, Buffer.from("photo"), { contentType: "image/jpeg" }),
  );
  const settings = dailySettings();
  expect(settings).not.toBeNull();
  if (!settings) return;

  expect(await removePhotos(settings, [path, `${id}/${randomUUID()}.jpg`])).toBe(1);
  expect(await callDatabase(ana.client.storage.from("receipts").list(id))).toEqual([]);
});
