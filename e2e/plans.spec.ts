import type { Page } from "@playwright/test";
import { createPerson } from "./accounts";
import { expect, skipEntrance, test } from "./helpers";
import { joinPlan, newExpense, newPlan, newSettledPlan, trashPlan } from "./plans";

// SPEC-plans.md §7. Who may do what is tested in supabase/tests/plans.test.sql.

test.beforeEach(async ({ page }) => {
  await skipEntrance(page);
});

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const heading = (page: Page, name: string) => page.getByRole("heading", { name, exact: true });
const tab = (page: Page, name: string) => page.getByRole("tab", { name, exact: true });
const PLAN_URL = /\/planes\/[0-9a-f]{8}-[0-9a-f-]{27}$/;

test("a person creates their first Plan and finds it in the list", async ({ page, context }) => {
  const errors: string[] = [];
  page.on("pageerror", ({ message }) => errors.push(message));
  await (await createPerson()).enter(context);
  await page.goto("/planes");
  await expect(page.getByText("Crea tu primer Plan")).toBeVisible();
  await page.getByRole("link", { name: "Nuevo Plan" }).click();

  await button(page, "Crear Plan").click();
  await expect(page.getByText("Ponle un nombre al Plan")).toBeVisible();
  await expect(page.getByLabel("Nombre del Plan")).toBeFocused();
  await page.getByLabel("Nombre del Plan").fill("a".repeat(51));
  await button(page, "Crear Plan").click();
  await expect(page.getByText("usa hasta 50 caracteres")).toBeVisible();

  await page.getByLabel("Nombre del Plan").fill("  Roomies   2027 ");
  await page.getByText("🏠").click();
  await expect(page.getByRole("radio", { name: "Casa" })).toBeChecked();
  await page.getByLabel("Moneda").selectOption("USD");
  await button(page, "Crear Plan").click();

  await expect(page).toHaveURL(PLAN_URL);
  await expect(heading(page, "Roomies 2027")).toBeVisible();
  await expect(page.getByText("Sin gastos todavía")).toBeVisible();
  await page.getByRole("link", { name: "Ajustes del Plan" }).click();
  await expect(page.getByRole("listitem").filter({ hasText: "Tú · Creó el Plan" })).toBeVisible();
  await page.goBack();

  // The address stays, so it can be opened again, and "back" skips the form.
  await page.reload();
  await expect(heading(page, "Roomies 2027")).toBeVisible();
  await page.getByRole("link", { name: "Regresar a tus Planes" }).click();
  await expect(heading(page, "Tus Planes")).toBeVisible();
  const card = page.getByRole("link", { name: /Roomies 2027/ });
  await expect(card).toContainText("🏠");
  await card.click();
  await expect(page).toHaveURL(PLAN_URL);
  expect(errors).toEqual([]);
});

test("an admin manages the Plan and the people without an account", async ({ page, context }) => {
  const ana = await createPerson("Ana");
  const id = await newPlan(ana);
  await ana.enter(context);
  await page.goto(`/planes/${id}/ajustes`);

  await button(page, "Invitar").click();
  const sheet = page.getByRole("dialog");
  await sheet.getByRole("button", { name: /Agregar a alguien sin cuenta/ }).click();
  await sheet.getByLabel("Nombre").fill("Tio Juan");
  await sheet.getByRole("button", { name: "Agregar al Plan" }).click();
  await expect(sheet).toBeHidden();
  const juan = page.getByRole("button", { name: /Tio Juan/ });
  await expect(juan).toContainText("Sin cuenta");

  await juan.click();
  await sheet.getByRole("button", { name: "Cambiar nombre" }).click();
  await expect(sheet.getByLabel("Nombre")).toHaveValue("Tio Juan");
  await sheet.getByLabel("Nombre").fill("Tío Juan");
  await sheet.getByRole("button", { name: "Guardar" }).click();
  await page.getByRole("button", { name: /Tío Juan/ }).click();

  await sheet.getByRole("button", { name: /Sacar del Plan/ }).click();
  await expect(sheet.getByRole("heading", { name: "¿Sacar a Tío Juan?" })).toBeVisible();
  await expect(sheet.getByRole("button", { name: "Mejor no" })).toBeFocused();
  await sheet.getByRole("button", { name: "Sacar del Plan" }).click();
  await expect(sheet).toBeHidden();
  await expect(page.getByText("1 de 50")).toBeVisible();

  await button(page, "Editar Plan").click();
  await sheet.getByLabel("Nombre del Plan").fill("Viaje a Oaxaca");
  await sheet.getByLabel("Moneda").selectOption("EUR");
  await sheet.getByRole("button", { name: "Guardar" }).click();
  const details = page.getByRole("region", { name: "El Plan", exact: true });
  await expect(details).toContainText("Viaje a Oaxaca");
  await expect(details).toContainText("Euro (EUR)");
});

test("an archived Plan takes no changes until it opens again", async ({ page, context }) => {
  const ana = await createPerson("Ana");
  const id = await newPlan(ana, { name: "Cena" });
  await ana.enter(context);
  await page.goto(`/planes/${id}/ajustes`);

  await page.getByRole("button", { name: /Archivar Plan/ }).click();
  const question = page.getByRole("alertdialog", { name: "¿Archivar este Plan?" });
  await question.getByRole("button", { name: "Archivar" }).click();
  await expect(question).toBeHidden();
  await expect(page.getByText("Este Plan está archivado.")).toBeVisible();
  await expect(button(page, "Invitar")).toBeHidden();
  await expect(button(page, "Editar Plan")).toBeHidden();

  await page.goto("/planes");
  await expect(page.getByText("No tienes Planes abiertos")).toBeVisible();
  await expect(page.getByRole("link", { name: /Cena/ })).toBeHidden();
  await tab(page, "Archivados").click();
  await expect(page).toHaveURL(/\/planes\?ver=archivados$/);
  await page.reload();
  await expect(tab(page, "Archivados")).toHaveAttribute("aria-selected", "true");
  await page.getByRole("link", { name: /Cena/ }).click();
  await button(page, "Reabrir").click();
  await expect(page.getByText("Este Plan está archivado.")).toBeHidden();
  await expect(button(page, "Invitar")).toBeVisible();
});

test("a Plan where everybody is even has its own section until the next expense", async ({
  page,
  context,
}) => {
  const ana = await createPerson("Ana");
  const id = await newSettledPlan(ana, { name: "Posada" });
  await ana.enter(context);
  await page.goto("/planes");
  await expect(page.getByText("Ya quedaron en todos tus Planes")).toBeVisible();
  await newPlan(ana, { name: "Depa" });
  await page.reload();
  const posada = page.getByRole("link", { name: /Posada/ });
  const depa = page.getByRole("link", { name: /Depa/ });
  await expect(depa).toBeVisible();
  await expect(posada).toBeHidden();

  await tab(page, "Ya quedaron").click();
  await expect(page).toHaveURL(/\/planes\?ver=ya-quedaron$/);
  await expect(posada).toContainText("Todos están a mano");
  await expect(depa).toBeHidden();

  // Coming back from it leads to where it is, and the bar leads to the first section.
  await posada.click();
  await expect(heading(page, "Posada")).toBeVisible();
  await page.getByRole("link", { name: "Regresar a tus Planes" }).click();
  await expect(tab(page, "Ya quedaron")).toHaveAttribute("aria-selected", "true");
  await expect(posada).toBeVisible();
  await page.getByRole("navigation").getByRole("link", { name: "Planes" }).click();
  await expect(tab(page, "Tus Planes")).toHaveAttribute("aria-selected", "true");
  await expect(depa).toBeVisible();

  // It is still open, so the "+" also offers it.
  await button(page, "Agregar").click();
  await button(page, "Agregar gasto").click();
  const question = page.getByRole("dialog", { name: "¿En qué Plan?" });
  await expect(question.getByRole("button", { name: /Posada/ })).toBeVisible();
  await question.getByRole("button", { name: "Cerrar" }).click();

  await newExpense(ana, id);
  await page.reload();
  await expect(posada).toContainText("Te deben");
  await tab(page, "Ya quedaron").click();
  await expect(page.getByText("Aquí van los que ya quedaron")).toBeVisible();
});

test("the sections that do not fit are announced and come into sight", async ({
  page,
  context,
}) => {
  await (await createPerson("Ana")).enter(context);
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto("/planes");
  const strip = page.locator(".yq-strip");
  const isWhole = (name: string) =>
    tab(page, name).evaluate((element) => {
      const box = element.getBoundingClientRect();
      const room = element.closest(".yq-strip")?.getBoundingClientRect();
      return room !== undefined && box.left >= room.left - 1 && box.right <= room.right + 1;
    });
  await expect(strip).toHaveAttribute("data-more-after");
  await expect(strip).not.toHaveAttribute("data-more-before");
  expect(await isWhole("Papelera")).toBe(false);

  await tab(page, "Archivados").click();
  await expect.poll(() => isWhole("Archivados")).toBe(true);
  await expect(strip).toHaveAttribute("data-more-before");
  await page.keyboard.press("ArrowRight");
  await expect.poll(() => isWhole("Papelera")).toBe(true);
  await expect(strip).not.toHaveAttribute("data-more-after");

  // Also when it opens there.
  await page.reload();
  await expect(tab(page, "Papelera")).toHaveAttribute("aria-selected", "true");
  expect(await isWhole("Papelera")).toBe(true);
});

test("the last section shows whole even if it stops while the pill still bounces", async ({
  page,
  context,
  browserName,
}) => {
  await (await createPerson("Ana")).enter(context);
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto("/planes");
  const strip = page.locator(".yq-strip");
  // Whenever the pill gets further past the end, the strip hears of a scroll, as when it stops there.
  const furthest = await strip.evaluateHandle((element) => {
    const seen = { past: 0 };
    const look = () => {
      const past = element.scrollWidth - (element.firstElementChild as HTMLElement).offsetWidth;
      if (past > seen.past) {
        seen.past = past;
        element.dispatchEvent(new Event("scroll"));
      }
      requestAnimationFrame(look);
    };
    look();
    return seen;
  });
  await tab(page, "Tus Planes").focus();
  await page.keyboard.press("End");
  await expect(strip).toHaveAttribute("data-more-before");
  await expect
    .poll(() => strip.evaluate((element) => element.getAnimations({ subtree: true }).length))
    .toBe(0);
  // WebKit does not always count the pill while it moves: there the bounce cannot confuse the strip.
  if (browserName === "chromium") {
    expect(await furthest.evaluate(({ past }) => past)).toBeGreaterThan(1);
  }
  await expect(strip).not.toHaveAttribute("data-more-after");
});

test("a deleted Plan waits in the trash until somebody wants it back", async ({
  page,
  context,
}) => {
  const ana = await createPerson("Ana");
  const id = await newPlan(ana, { name: "Me equivoqué" });
  await newPlan(ana, { name: "Depa" });
  await ana.enter(context);
  await page.goto(`/planes/${id}/ajustes`);
  // Nobody else could open it, so there is no way to just leave.
  await expect(page.getByRole("button", { name: /Salir del Plan/ })).toBeHidden();

  await page.getByRole("button", { name: /Eliminar Plan/ }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Eliminar" }).click();
  await expect(page).toHaveURL(/\/planes$/);
  await expect(page.getByText("El Plan está en la papelera")).toBeVisible();
  await expect(page.getByRole("link", { name: /Depa/ })).toBeVisible();
  await expect(page.getByText("Me equivoqué")).toBeHidden();

  await tab(page, "Papelera").click();
  const trashed = page.getByRole("listitem").filter({ hasText: "Me equivoqué" });
  await expect(trashed).toContainText("Se borra en 30 días");
  await trashed.getByRole("button", { name: "Recuperar" }).click();
  await expect(page.getByText("El Plan está de vuelta en Tus Planes")).toBeVisible();
  await expect(page.getByText("La papelera está vacía")).toBeVisible();
  await tab(page, "Tus Planes").click();
  await page.getByRole("link", { name: /Me equivoqué/ }).click();
  await expect(heading(page, "Me equivoqué")).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Agregar gasto" }).or(button(page, "Agregar gasto")).first(),
  ).toBeVisible();
});

test("a Plan in the trash can be deleted forever, after asking", async ({ page, context }) => {
  const ana = await createPerson("Ana");
  await trashPlan(ana, await newPlan(ana, { name: "Me equivoqué" }));
  await ana.enter(context);
  await page.goto("/planes?ver=papelera");

  await button(page, "Borrar para siempre").click();
  const question = page.getByRole("alertdialog", { name: "¿Borrar «Me equivoqué» para siempre?" });
  await question.getByRole("button", { name: "Cancelar" }).click();
  await expect(question).toBeHidden();
  await expect(page.getByText("Me equivoqué", { exact: true })).toBeVisible();

  await button(page, "Borrar para siempre").click();
  await question.getByRole("button", { name: "Borrar para siempre" }).click();
  await expect(page.getByText("El Plan se borró para siempre")).toBeVisible();
  await expect(page.getByText("La papelera está vacía")).toBeVisible();
  const { data } = await ana.client.rpc("my_plans");
  expect(data).toEqual([]);
});

test("only an admin decides about a Plan in the trash", async ({ page, context }) => {
  const ana = await createPerson("Ana");
  const beto = await createPerson("Beto");
  const id = await newPlan(ana, { name: "Posada" });
  await joinPlan(ana, beto, id);
  await trashPlan(ana, id);
  await beto.enter(context);

  await page.goto("/planes?ver=papelera");
  await expect(page.getByText("Un admin lo puede recuperar.")).toBeVisible();
  await expect(button(page, "Recuperar")).toBeHidden();
  await expect(button(page, "Borrar para siempre")).toBeHidden();

  // Whoever opens it with its address can only read it.
  await page.goto(`/planes/${id}`);
  await expect(page.getByText("Este Plan está en la papelera")).toBeVisible();
  await expect(button(page, "Agregar gasto")).toBeHidden();
});

test("the Plans go in the order that the person chose", async ({ page, context }) => {
  const ana = await createPerson("Ana");
  for (const name of ["Zacatecas", "Ánimas", "Mudanza"]) await newPlan(ana, { name });
  await ana.enter(context);
  await page.goto("/planes");
  const names = async () =>
    // Not the inner text: Safari leaves it empty in the cards that are not in sight yet.
    (await page.locator(".yq-plan-name").allTextContents()).map((text) => text.replace(/\W*/u, ""));
  const order = page.getByRole("button", { name: /^Ordenados por/ });
  await expect(order).toContainText("Último actualizado");
  await expect.poll(async () => (await names()).join()).toMatch(/Mudanza.*nimas.*Zacatecas/);

  await order.click();
  await page.getByRole("dialog").getByText("Nombre, de la A a la Z").click();
  await page.getByRole("dialog").getByRole("button", { name: "Listo" }).click();
  await expect(order).toContainText("Nombre, de la A a la Z");
  await expect.poll(async () => (await names()).join()).toMatch(/nimas.*Mudanza.*Zacatecas/);

  // This device remembers it.
  await page.reload();
  await expect(order).toContainText("Nombre, de la A a la Z");
  await expect.poll(async () => (await names()).join()).toMatch(/nimas.*Mudanza.*Zacatecas/);
});

test("a Plan of other people looks like one that does not exist", async ({ page, context }) => {
  const id = await newPlan(await createPerson("Ana"), { name: "Secreto" });
  const beto = await createPerson("Beto");
  await beto.enter(context);

  for (const address of [
    `/planes/${id}`,
    `/planes/${id}/ajustes`,
    "/planes/00000000-0000-4000-8000-000000000000",
    "/planes/plan",
  ]) {
    await page.goto(address);
    await expect(page.getByText("No encontramos este Plan")).toBeVisible();
    await expect(page.getByText("Secreto")).toBeHidden();
  }
  await page.getByRole("link", { name: "Ver tus Planes" }).click();
  await expect(page.getByText("Crea tu primer Plan")).toBeVisible();
});

test("says when there is no internet and tries again", async ({ page, context }) => {
  const ana = await createPerson("Ana");
  await newPlan(ana, { name: "Depa" });
  await ana.enter(context);
  await page.route("**/rpc/my_plans**", (route) => route.abort("internetdisconnected"));
  await page.goto("/planes");
  await expect(page.getByText("No pudimos cargar tus Planes")).toBeVisible();
  await expect(page.getByText("No hay conexión")).toBeVisible();

  await page.unroute("**/rpc/my_plans**");
  await button(page, "Reintentar").click();
  await expect(page.getByRole("link", { name: /Depa/ })).toBeVisible();
});

test("a refusal of the database is explained where it happened", async ({ page, context }) => {
  const ana = await createPerson("Ana");
  const id = await newPlan(ana);
  await ana.enter(context);
  await page.goto(`/planes/${id}/ajustes`);
  await expect(button(page, "Editar Plan")).toBeVisible();

  // Meanwhile, the Plan is archived from another device.
  await ana.client.rpc("archive_plan", { plan_id: id });
  await button(page, "Editar Plan").click();
  const sheet = page.getByRole("dialog");
  await sheet.getByLabel("Nombre del Plan").fill("Otro nombre");
  await sheet.getByRole("button", { name: "Guardar" }).click();
  await expect(sheet.getByRole("alert")).toContainText("Este Plan está archivado");
});

test("the next person on the same device sees nothing of the last one", async ({
  page,
  context,
}) => {
  const ana = await createPerson("Ana");
  await newPlan(ana, { name: "Regalo de Beto" });
  await ana.enter(context);
  await page.goto("/planes");
  await expect(page.getByText("Regalo de Beto")).toBeVisible();

  await button(page, "Tu perfil").click();
  await button(page, "Cerrar sesión").click();
  await button(page, "En este dispositivo").click();
  await expect(page).toHaveURL(/\/entrar/);

  await (await createPerson("Beto")).enter(context);
  // Moves without reloading, so whatever stayed in memory would show up.
  await page.evaluate(() => window.history.pushState(null, "", "/planes"));
  await page.goto("/planes");
  await expect(page.getByText("Crea tu primer Plan")).toBeVisible();
  await expect(page.getByText("Regalo de Beto")).toBeHidden();
});
