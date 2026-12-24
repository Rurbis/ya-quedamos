import type { Page } from "@playwright/test";
import { createPerson } from "./accounts";
import { expect, skipEntrance, test } from "./helpers";
import { callDatabase, joinPlan, newExpense, newInvite, newPlan, newSettlement } from "./plans";

// What a Plan asks of a person: SPEC-plans.md §3 and SPEC-notifications.md §2.

test.beforeEach(async ({ page }) => {
  await skipEntrance(page);
});

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const attention = (page: Page) => page.getByRole("region", { name: "Esperan tu respuesta" });
const inviteHint = (page: Page) => page.getByRole("note").filter({ hasText: "Invita aquí" });
const expenseHint = (page: Page) => page.getByRole("note").filter({ hasText: "Anota aquí" });

test("what waits for an answer is the first thing in the Plan, and shows on its card", async ({
  page,
  context,
}) => {
  const ana = await createPerson("Ana");
  const luis = await createPerson("Luis");
  const id = await newPlan(ana);
  await joinPlan(ana, luis, id);
  await newExpense(ana, id);
  await newSettlement(luis, id, { from: 1, to: 0, amountMinor: 5_000 });
  await ana.enter(context);
  await page.goto("/planes");
  // The notices of the same screen also lead to the Plan.
  const card = page.getByRole("link").filter({ has: page.locator(".yq-plan-face") });
  await expect(card).toHaveAccessibleName(/Creado hoy.*1 pago por confirmar/);
  await expect(card.locator(".yq-plan-mark")).toHaveText("1");

  for (const name of ["Beto", "Carla"]) {
    const person = await createPerson(name);
    const token = await newInvite(ana, id);
    await callDatabase(person.client.rpc("request_to_join", { token }));
  }
  // It changes by itself.
  await expect(card.locator(".yq-plan-mark")).toHaveText("3");
  await expect(card).toHaveAccessibleName(/1 pago por confirmar y 2 personas quieren unirse/);

  await page.goto(`/planes/${id}`);
  await expect(attention(page)).toBeInViewport({ ratio: 1 });
  await expect(attention(page).getByRole("listitem")).toHaveCount(2);
  const balance = page.getByText("Te deben", { exact: true });
  const [notice, amount] = [await attention(page).boundingBox(), await balance.boundingBox()];
  expect(notice?.y ?? Infinity).toBeLessThan(amount?.y ?? 0);

  await button(page, "Ver 1 más").click();
  await expect(attention(page).getByRole("listitem")).toHaveCount(3);
  await button(page, "Contestar a Beto").click();
  await button(page, "Rechazar").click();
  await button(page, "Contestar a Carla").click();
  await button(page, "Aceptar").click();
  await expect(attention(page).getByRole("listitem")).toHaveCount(1);
  await button(page, "Confirmar").click();
  await expect(page.getByText("Pago confirmado")).toBeVisible();
  await expect(attention(page)).toBeHidden();
  await page.getByRole("link", { name: "Regresar a tus Planes" }).click();
  await expect(card).toBeVisible();
  await expect(card.locator(".yq-plan-mark")).toHaveCount(0);
});

test("a new Plan says where to invite and then where to add an expense", async ({
  page,
  context,
}) => {
  const ana = await createPerson("Ana");
  const luis = await createPerson("Luis");
  const id = await newPlan(ana);
  await ana.enter(context);
  // A phone with the bars of its browser in sight: the button still shows over the dock.
  await page.setViewportSize({ width: 360, height: 655 });
  await page.goto(`/planes/${id}`);
  await expect(inviteHint(page)).toBeVisible();
  const dock = await page.locator(".yq-dock").boundingBox();
  const shortcut = await button(page, "Invitar").boundingBox();
  expect((shortcut?.y ?? 0) + (shortcut?.height ?? 0)).toBeLessThanOrEqual(dock?.y ?? 0);

  // Its tip is over the button.
  await expect(inviteHint(page)).toBeVisible();
  const tip = await inviteHint(page).evaluate((note) => {
    const { left, width } = note.getBoundingClientRect();
    return left + (width * parseFloat(getComputedStyle(note).getPropertyValue("--at"))) / 100;
  });
  const invite = await button(page, "Invitar").boundingBox();
  expect(Math.abs(tip - ((invite?.x ?? 0) + (invite?.width ?? 0) / 2))).toBeLessThan(4);
  await expect(expenseHint(page)).toBeHidden();

  // Following it is enough: it does not come back.
  await button(page, "Invitar").click();
  await page.getByRole("dialog").getByRole("button", { name: "Cerrar" }).click();
  await expect(inviteHint(page)).toBeHidden();
  await page.reload();
  await expect(button(page, "Invitar")).toBeVisible();
  await expect(inviteHint(page)).toBeHidden();

  // Somebody comes in, and the next step is the first expense.
  await joinPlan(ana, luis, id);
  await expect(expenseHint(page)).toBeVisible();
  await expect(expenseHint(page)).toBeInViewport({ ratio: 1 });
  await expenseHint(page).getByRole("button", { name: "Cerrar la pista" }).click();
  await expect(expenseHint(page)).toBeHidden();
  await page.reload();
  await expect(button(page, "Agregar gasto")).toBeVisible();
  await expect(expenseHint(page)).toBeHidden();

  // It is about this device: Luis has not seen it on his, and it leaves with the first expense.
  await context.clearCookies();
  await page.evaluate(() => localStorage.clear());
  await luis.enter(context);
  await page.goto(`/planes/${id}`);
  await expect(expenseHint(page)).toBeVisible();
  await newExpense(ana, id);
  await expect(expenseHint(page)).toBeHidden();
});
