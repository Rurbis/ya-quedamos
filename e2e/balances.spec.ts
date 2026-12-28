import type { Locator, Page } from "@playwright/test";
import { createPerson, type Device } from "./accounts";
import { expect, skipEntrance, test } from "./helpers";
import { callDatabase, joinPlan, newExpense, newPlan, newSettlement, readBalances } from "./plans";

// SPEC-balances.md §7. Who may do what, and the math, are tested in supabase/tests/balances.test.sql.

test.beforeEach(async ({ page }) => {
  await skipEntrance(page);
});

const button = (page: Page, name: string | RegExp) =>
  page.getByRole("button", { name, exact: typeof name === "string" });
const sheet = (page: Page, name: string) => page.getByRole("dialog", { name, exact: true });
const balancesTab = (page: Page) => page.getByRole("tab", { name: "Saldos" });

/** Ana, who runs the Plan and paid $300, and Luis, who owes her half. */
async function anaAndLuis(): Promise<{ ana: Device; luis: Device; id: string }> {
  const [ana, luis] = await Promise.all([createPerson("Ana"), createPerson("Luis")]);
  const id = await newPlan(ana);
  await joinPlan(ana, luis, id);
  await newExpense(ana, id);
  return { ana, luis, id };
}

test("the color of a card says how each person is in that Plan", async ({ browser }) => {
  const { ana, luis } = await anaAndLuis();
  await newPlan(ana, { name: "Sin gastos" });

  const cardsOf = async (person: typeof ana) => {
    const context = await browser.newContext();
    await person.enter(context);
    const page = await context.newPage();
    await skipEntrance(page);
    await page.goto("/planes");
    return (name: RegExp) => page.getByRole("link", { name });
  };
  const face = (card: Locator) => card.locator(".yq-plan-face");

  const anaCard = await cardsOf(ana);
  await expect(anaCard(/Viaje a la playa/)).toContainText("Te deben");
  await expect(face(anaCard(/Viaje a la playa/))).toHaveAttribute("data-tone", "owed");
  await expect(anaCard(/Sin gastos/)).toContainText("Estás a mano");
  await expect(face(anaCard(/Sin gastos/))).toHaveAttribute("data-tone", "even");

  const luisCard = await cardsOf(luis);
  await expect(luisCard(/Viaje a la playa/)).toContainText("Debes");
  await expect(face(luisCard(/Viaje a la playa/))).toHaveAttribute("data-tone", "owes");
});

test("a payment counts when whoever received it confirms it, and the last one is a party", async ({
  page,
  context,
  browser,
}) => {
  const { ana, luis, id } = await anaAndLuis();
  await luis.enter(context);
  await page.goto(`/planes/${id}`);

  // Three taps: record, look and save.
  await button(page, "Registrar pago").click();
  const form = sheet(page, "Registrar pago");
  await expect(form.getByLabel("Monto del pago")).toHaveValue("150");
  await expect(form.getByText("Con esto queda saldado")).toBeVisible();
  await expect(form.getByText("Cuenta cuando Ana lo confirme.")).toBeVisible();
  await form.getByRole("button", { name: "Guardar pago" }).click();
  await expect(form).toBeHidden();
  await expect(page.getByText("Pago registrado")).toBeVisible();

  // It shows in the payments, and the balances did not move.
  await expect(balancesTab(page)).toHaveAttribute("aria-selected", "true");
  await expect(button(page, /Le pagaste a Ana/)).toContainText("Falta que Ana lo confirme");
  expect(await readBalances(ana, id)).toEqual([15_000, -15_000]);
  await page.getByRole("tab", { name: "Gastos" }).click();
  const expense = button(page, /Pagó Ana/);
  await expect(expense).toContainText("debes$150.00");

  const anaContext = await browser.newContext();
  await ana.enter(anaContext);
  const anaPage = await anaContext.newPage();
  await skipEntrance(anaPage);
  await anaPage.goto("/planes");
  await expect(anaPage.getByRole("link", { name: /Viaje a la playa/ })).toContainText(
    "1 pago por confirmar",
  );
  await anaPage.getByRole("link", { name: /Viaje a la playa/ }).click();
  await expect(anaPage.getByText("Luis dice que te pagó $150.00")).toBeVisible();
  await button(anaPage, "Confirmar").click();

  const party = anaPage.getByRole("dialog", { name: "¡Ya quedaron!" });
  await expect(party).toContainText("Viaje a la playa quedó en ceros");
  await party.getByRole("button", { name: "Listo" }).click();
  await expect(party).toBeHidden();
  expect(await readBalances(ana, id)).toEqual([0, 0]);

  // The expense no longer says that somebody owes it, on either side.
  await page.getByRole("dialog", { name: "¡Ya quedaron!" }).getByRole("button").click();
  await expect(expense).toContainText("pagaste$150.00");
  await expense.click();
  await expect(page.getByText("Ya pagaste tu parte.")).toBeVisible();
  await button(page, "Cerrar").click();
  await expect(button(anaPage, /Pagaste tú/)).toContainText("te pagaron$150.00");
  await balancesTab(page).click();

  // The way back leads to its new section.
  await anaPage.getByRole("link", { name: "Regresar a tus Planes" }).click();
  await expect(anaPage.getByRole("tab", { name: "Ya quedaron" })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  await anaPage.getByRole("link", { name: /Viaje a la playa/ }).click();

  // Everybody is even: an admin is told about archiving the Plan.
  await balancesTab(anaPage).click();
  await expect(anaPage.getByText("Todos están a mano").last()).toBeVisible();
  await button(anaPage, "Archivar el Plan").click();
  await anaPage.getByRole("alertdialog").getByRole("button", { name: "Archivar" }).click();
  await expect(anaPage.getByText("El Plan quedó archivado")).toBeVisible();
  await expect(button(anaPage, "Registrar pago")).toBeHidden();
  await expect(button(anaPage, /Luis te pagó/)).toBeVisible();
  await anaContext.close();

  // Coming back to a Plan that was already even is not a party. The tab is the one that was open.
  await page.reload();
  await expect(page.getByText("¡Ya quedaron!").first()).toBeVisible();
  await expect(balancesTab(page)).toHaveAttribute("aria-selected", "true");
  await expect(page.getByText("Nadie le debe nada a nadie.").first()).toBeVisible();
  await expect(button(page, "Archivar el Plan")).toBeHidden();
  await expect(page.getByRole("dialog", { name: "¡Ya quedaron!" })).toBeHidden();
});

test("a payment covers the oldest expenses first", async ({ page, context }) => {
  const { ana, luis, id } = await anaAndLuis();
  await newExpense(ana, id, { description: "Cena", amountMinor: 10_000 });
  await newSettlement(ana, id, { from: 1, to: 0, amountMinor: 17_000 });
  await luis.enter(context);
  await page.goto(`/planes/${id}`);

  await expect(button(page, /Cena/)).toContainText("debes$30.00de $50.00");
  await expect(button(page, /Pagó Ana/).filter({ hasNotText: "Cena" })).toContainText(
    "pagaste$150.00",
  );
  await button(page, /Cena/).click();
  await expect(sheet(page, "Cena").getByText("Debes $30.00 de $50.00.")).toBeVisible();
});

test("a payment that did not arrive changes nothing", async ({ page, context }) => {
  const { ana, luis, id } = await anaAndLuis();
  await newSettlement(luis, id, { from: 1, to: 0, amountMinor: 15_000 });
  await ana.enter(context);
  await page.goto(`/planes/${id}`);

  await button(page, "No me llegó").click();
  const question = page.getByRole("alertdialog");
  await expect(question).toContainText("Luis verá que no se confirmó");
  await question.getByRole("button", { name: "No me llegó" }).click();
  await expect(page.getByText("El pago no se confirmó")).toBeVisible();
  await expect(page.getByText("Luis dice que te pagó")).toBeHidden();
  // The button is gone: the focus stays with the accounts, not at the top of the page.
  await expect(page.getByRole("group", { name: "Las cuentas del Plan" })).toBeFocused();
  expect(await readBalances(ana, id)).toEqual([15_000, -15_000]);

  await balancesTab(page).click();
  await expect(button(page, /Luis te pagó/)).toContainText("No lo confirmaste");
  await page.goto(`/planes/${id}/actividad`);
  await expect(page.getByText("No confirmaste un pago")).toBeVisible();
});

test("an admin records a payment for somebody without an account, and can undo it", async ({
  page,
  context,
}) => {
  const ana = await createPerson("Ana");
  const id = await newPlan(ana);
  for (const name of ["Abuela", "Beto"]) {
    await callDatabase(ana.client.rpc("add_pending_member", { plan_id: id, name }));
  }
  // Grandma paid $300 for the three of them.
  await newExpense(ana, id, { paidBy: { 1: 30_000 } });
  await ana.enter(context);
  await page.goto(`/planes/${id}`);
  await balancesTab(page).click();

  // Beto and Grandma cannot use the app: Ana writes down part of what he gave her.
  await button(page, /Beto le paga a Abuela/).click();
  const form = sheet(page, "Registrar pago");
  await form.getByLabel("Monto del pago").fill("40");
  await expect(form.getByText("Después de este pago faltarían $60.00")).toBeVisible();
  await expect(form.getByText(/un admin responde por quien no tiene cuenta/)).toBeVisible();
  await form.getByRole("button", { name: "Guardar pago" }).click();
  await expect(page.getByText("Ya cuenta en los saldos.")).toBeVisible();
  expect(await readBalances(ana, id)).toEqual([-10_000, 16_000, -6_000]);

  // What Beto still owes, line by line.
  await button(page, /Beto Ver de dónde sale/).click();
  const account = sheet(page, "Las cuentas de Beto");
  await expect(account).toContainText("Debe $60.00");
  await expect(account.getByRole("listitem")).toHaveCount(2);
  await expect(account).toContainText("Beto le pagó a Abuela");
  await expect(account).toContainText("Le tocan $100.00");
  await account.getByRole("button", { name: "Cerrar" }).click();

  await button(page, /Beto le pagó a Abuela/).click();
  const details = sheet(page, "Beto le pagó a Abuela");
  await expect(details).toContainText("Lo registraste hoy.");
  await details.getByRole("button", { name: "Cancelar este pago" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Cancelar el pago" }).click();
  await expect(page.getByText("Pago cancelado")).toBeVisible();
  await expect(details).toBeHidden();
  await expect(button(page, /Beto le pagó a Abuela/)).toBeHidden();
  expect(await readBalances(ana, id)).toEqual([-10_000, 20_000, -10_000]);
});

test("the form says what is wrong and what else is waiting", async ({ page, context }) => {
  const { luis, id } = await anaAndLuis();
  await newSettlement(luis, id, { from: 1, to: 0, amountMinor: 15_000 });
  await luis.enter(context);
  await page.goto(`/planes/${id}`);
  await button(page, "Registrar pago").click();
  const form = sheet(page, "Registrar pago");
  await expect(form.getByText(/ya hay un pago de \$150.00 por confirmar/)).toBeVisible();

  const amount = form.getByLabel("Monto del pago");
  await amount.fill("");
  await form.getByRole("button", { name: "Guardar pago" }).click();
  await expect(form.getByText("Escribe cuánto fue, por ejemplo 150.50")).toBeVisible();
  await expect(amount).toBeFocused();
  await amount.fill("mucho");
  await expect(form.getByText("Ese monto no se entiende")).toBeVisible();
  await amount.fill("200");
  await expect(form.getByText("Son $50.00 de más, que quedarían a tu favor")).toBeVisible();

  // Choosing the other person on one side swaps them.
  await form.getByRole("button", { name: /Cambiar quién pagó/ }).click();
  await sheet(page, "¿Quién pagó?").getByRole("button", { name: /Ana/ }).click();
  await expect(form.getByText("Pagó Ana")).toBeVisible();
  await expect(form.getByText("Recibiste tú")).toBeVisible();
  await expect(form.getByText(/porque tú lo recibiste/)).toBeVisible();
  await expect(form.getByText("Según las cuentas, a Ana no le toca pagarte")).toBeVisible();
});
