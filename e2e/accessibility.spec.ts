import AxeBuilder from "@axe-core/playwright";
import type { Locator, Page } from "@playwright/test";
import { createPerson, newEmail, readCode } from "./accounts";
import { asOwner } from "./database";
import { SCREENS, expect, publishAfterOpening, skipEntrance, test } from "./helpers";
import { callDatabase, newPlan } from "./plans";
import { ticketPhoto } from "./tickets";

// CONSTRAINTS.md: no critical or serious axe violations (WCAG 2.2 AA), in both themes. The config runs
// every test here on a desktop browser and on an emulated phone.

const THEMES = ["light", "dark"] as const;

const WCAG_22_AA = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

/** The Plan of somebody new, to scan tickets in it without changing the one that the tests share. */
async function openNewPlan(page: Page) {
  await skipEntrance(page);
  const ana = await createPerson("Ana");
  const id = await newPlan(ana);
  await callDatabase(ana.client.rpc("add_pending_member", { plan_id: id, name: "Luis" }));
  await ana.enter(page.context());
  await page.goto(`/planes/${id}`);
  const scan = page.getByRole("dialog", { name: "Escanear ticket" });
  return {
    scan,
    form: page.getByRole("dialog", { name: "Nuevo gasto" }),
    openScan: () => page.getByRole("button", { name: "Escanear", exact: true }).click(),
    choose: async (kind: Parameters<typeof ticketPhoto>[1]) =>
      scan.locator('input[type="file"]').setInputFiles(await ticketPhoto(page, kind)),
  };
}

/**
 * Entrances fade in: measure colors once everything that ends has ended. It looks at the state of each
 * animation because `finished` never comes in WebKit for one that is out of the screen.
 */
async function settle(page: Page) {
  await page.waitForFunction(() =>
    document
      .getAnimations()
      .every(
        ({ effect, playState }) =>
          playState !== "running" || effect?.getComputedTiming().endTime === Infinity,
      ),
  );
}

async function expectNoViolations(page: Page, scope?: string) {
  await settle(page);
  const builder = new AxeBuilder({ page }).withTags(WCAG_22_AA);
  if (scope) builder.include(scope);
  const { violations } = await builder.analyze();
  // Every impact counts, not only the critical and serious ones CONSTRAINTS.md asks for.
  expect(
    violations.map(({ id, impact, nodes }) => ({
      id,
      impact,
      nodes: nodes.map((node) => `${node.target.join(" ")}: ${node.failureSummary}`),
    })),
  ).toEqual([]);
}

// Each one checks many sheets, and axe takes its time when every browser runs at once.
test.describe.configure({ timeout: 60_000 });

test.beforeEach(async ({ page }) => {
  await skipEntrance(page);
});

for (const colorScheme of THEMES) {
  test.describe(`${colorScheme} theme`, () => {
    test.beforeEach(async ({ page }) => {
      await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
    });

    for (const path of SCREENS) {
      test(`${path} has no accessibility violations`, async ({ page, openScreen }) => {
        await openScreen(path);
        await expectNoViolations(page);
      });
    }

    test("the card holder of many Plans has no accessibility violations", async ({
      page,
      context,
    }) => {
      const ana = await createPerson("Ana");
      for (const name of ["Uno", "Dos", "Tres", "Cuatro", "Cinco", "Seis"]) {
        await newPlan(ana, { name });
      }
      await ana.enter(context);
      await page.emulateMedia({ colorScheme, reducedMotion: "no-preference" });
      await page.goto("/planes");
      const cards = page.locator(".yq-wallet-card");
      await expect(cards).toHaveCount(6);
      await expectNoViolations(page);
      await cards.nth(3).scrollIntoViewIfNeeded();
      await page.evaluate(() => window.scrollBy(0, 720));
      await expectNoViolations(page);

      await page.getByRole("button", { name: /^Ordenados por/ }).click();
      await expect(page.getByRole("dialog", { name: "Ordenar tus Planes" })).toBeVisible();
      await expectNoViolations(page, "dialog[open]");
    });

    test("a screen that could not be drawn has no accessibility violations", async ({
      page,
      openScreen,
    }) => {
      await publishAfterOpening(page);
      await openScreen("/planes/[plan]");
      // As if it had just reloaded by itself, and the file were still missing.
      await page.evaluate(() => sessionStorage.setItem("yq-reloaded-at", String(Date.now())));
      await page.getByRole("link", { name: "Gráficas" }).click();
      await expect(page.getByRole("heading", { name: "Hay una versión nueva" })).toBeVisible();
      await expectNoViolations(page);
    });

    test("the card to download the accounts has no violations once a file is made", async ({
      page,
      openScreen,
    }) => {
      await page.addInitScript(() => {
        Object.defineProperty(navigator, "canShare", { value: () => true });
      });
      await openScreen("/planes/[plan]/graficas");
      const card = page.getByRole("region", { name: "Descargar las cuentas" });
      await Promise.all([
        page.waitForEvent("download"),
        card.getByRole("button", { name: "Excel", exact: true }).click(),
      ]);
      await expect(card.getByRole("button", { name: "Compartir" })).toBeVisible();
      await expectNoViolations(page, "#descargar");
    });

    test("the layers of the catalog have no accessibility violations", async ({ page }) => {
      await page.goto("/diseno");
      const layers = page.getByRole("region", { name: "Capas" });

      await layers.getByRole("button", { name: "Agregar gasto" }).click();
      await expect(page.getByRole("dialog", { name: "Nuevo gasto" })).toBeVisible();
      await expectNoViolations(page, "dialog[open]");
      await page.keyboard.press("Escape");

      await layers.getByRole("button", { name: "Eliminar gasto" }).click();
      await expect(page.getByRole("alertdialog")).toBeVisible();
      await expectNoViolations(page, "dialog[open]");
      await page.keyboard.press("Escape");

      await page.getByRole("button", { name: "Ver ¡Ya quedaron!" }).click();
      await expect(page.getByRole("button", { name: "Listo" })).toBeVisible();
      await expectNoViolations(page, "dialog[open]");
      await page.getByRole("button", { name: "Listo" }).click();

      await page.getByRole("button", { name: "Mostrar aviso" }).click();
      await expect(page.getByRole("button", { name: "Deshacer" })).toBeVisible();
      await expectNoViolations(page, "[data-sonner-toaster]");
    });

    test("the steps to sign in have no accessibility violations", async ({ page }) => {
      const email = newEmail();
      await page.goto("/entrar");
      await page.getByRole("button", { name: "Mandarme un código" }).click();
      await page.getByRole("button", { name: "Usar contraseña" }).click();
      await expectNoViolations(page);

      await page.goto("/contrasena");
      await page.getByLabel("Correo").fill(email);
      await page.getByRole("button", { name: "Mandarme un código" }).click();
      await page.getByRole("button", { name: "Continuar" }).click();
      await expect(page.getByText("Faltan números")).toBeVisible();
      await expectNoViolations(page);

      await page.getByLabel("Código").fill(await readCode(email));
      await page.getByRole("button", { name: "Guardar contraseña" }).click();
      await expect(page.getByText("Le faltan caracteres")).toBeVisible();
      await expectNoViolations(page);
    });

    test("the menu of the photo and the tag of the last way to sign in have no accessibility violations", async ({
      page,
      context,
    }) => {
      await page.addInitScript(() => localStorage.setItem("yq-sign-in", "password"));
      await page.goto("/entrar");
      await expect(page.getByText("Último usado")).toBeVisible();
      await expectNoViolations(page);
      await page.getByRole("button", { name: "Usar contraseña" }).click();
      await expect(page.getByRole("button", { name: "Entrar" })).toHaveAccessibleDescription(
        "Último usado",
      );
      await expectNoViolations(page);

      await (await createPerson()).enter(context);
      await page.goto("/planes");
      await page.getByRole("button", { name: "Tu perfil" }).click();
      await expect(page.getByRole("button", { name: "Cerrar sesión" })).toBeVisible();
      await expectNoViolations(page);
    });

    test("the layers of Ajustes have no accessibility violations", async ({ page, context }) => {
      await (await createPerson()).enter(context);
      await page.goto("/ajustes");
      for (const name of ["Editar perfil", "Cerrar sesión", "Eliminar mi cuenta"]) {
        await page.getByRole("button", { name }).click();
        const sheet = page.getByRole("dialog", { name });
        await expect(sheet.getByRole("button").nth(1)).toBeVisible();
        await expectNoViolations(page, "dialog[open]");
        await page.keyboard.press("Escape");
        await expect(sheet).toBeHidden();
      }
    });

    test("the panel of the platform and its limits have no accessibility violations", async ({
      page,
      context,
      author,
    }) => {
      // Something in every part of the panel: an open alert and a chart.
      asOwner(
        `insert into private.receipt_scans (user_id, created_at, finished_at, outcome)
         values ('${author.userId}', now() - interval '1 day', now() - interval '1 day', 'read')`,
      );
      await author.enter(context);
      await page.goto("/admin");
      await page.getByRole("button", { name: /^Límites/ }).click();
      const sheet = page.getByRole("dialog", { name: "Límites de la lectura" });
      // With its errors showing: a wrong number never reaches the database, so nothing changes.
      await sheet.getByLabel("Tickets por persona al mes").fill("101");
      await sheet.getByRole("button", { name: "Guardar" }).click();
      await expect(sheet.getByText("Escribe un número entero de 0 a 100.")).toBeVisible();
      await expectNoViolations(page, "dialog[open]");
      await page.keyboard.press("Escape");
      await expect(sheet).toBeHidden();
      await page.getByText("Ver como tabla").click();
      await expectNoViolations(page);
    });

    test("the layers of the settings of a Plan have no accessibility violations", async ({
      page,
      openScreen,
    }) => {
      await openScreen("/planes/[plan]/ajustes");
      const sheet = page.locator("dialog[open]");

      await page.getByRole("button", { name: /Guadalupe/ }).click();
      await expect(sheet.getByRole("button", { name: "Aceptar" })).toBeVisible();
      await expectNoViolations(page, "dialog[open]");
      await page.keyboard.press("Escape");
      await expect(sheet).toBeHidden();

      await page.getByRole("button", { name: "Invitar", exact: true }).click();
      await expect(sheet.getByRole("listitem")).toHaveCount(3);
      await expectNoViolations(page, "dialog[open]");
      const otherWays = sheet.getByRole("button", { name: "Otras formas de invitar" });

      await sheet.getByRole("button", { name: /Invitar a tus amigos/ }).click();
      await expect(sheet.getByText("Invitación enviada")).toBeVisible();
      await expectNoViolations(page, "dialog[open]");
      await sheet
        .getByRole("button", { name: /^Invitar a / })
        .first()
        .click();
      await expect(sheet.getByRole("button", { name: "Mandar invitación" })).toBeVisible();
      await expectNoViolations(page, "dialog[open]");
      await sheet.getByRole("button", { name: "Regresar a la lista" }).click();
      await otherWays.click();

      await sheet.getByRole("button", { name: /Crear un link/ }).click();
      await expect(sheet.getByText("Links activos")).toBeVisible();
      await expectNoViolations(page, "dialog[open]");
      // The database is left alone: its answer is made up here.
      await page.route("**/rpc/create_invite", (route) => route.fulfill({ json: "x".repeat(43) }));
      await sheet.getByRole("button", { name: "Crear link" }).click();
      await expect(sheet.getByLabel("Tu link está listo")).toBeVisible();
      await expectNoViolations(page, "dialog[open]");
      await otherWays.click();
      await sheet.getByRole("button", { name: /Agregar a alguien sin cuenta/ }).click();
      await sheet.getByRole("button", { name: "Agregar al Plan" }).click();
      await expect(sheet.getByText("Escribe cómo se llama")).toBeVisible();
      await expectNoViolations(page, "dialog[open]");
      await page.keyboard.press("Escape");
      await expect(sheet).toBeHidden();

      await page.getByRole("button", { name: /Sofía/ }).click();
      await expectNoViolations(page, "dialog[open]");
      await sheet.getByRole("button", { name: /Sacar del Plan/ }).click();
      await expect(sheet.getByRole("button", { name: "Mejor no" })).toBeVisible();
      await expectNoViolations(page, "dialog[open]");
      await page.keyboard.press("Escape");
      await expect(sheet).toBeHidden();

      await page.getByRole("button", { name: "Editar Plan" }).click();
      await expect(sheet.getByLabel("Nombre del Plan")).toBeVisible();
      await expectNoViolations(page, "dialog[open]");
      await page.keyboard.press("Escape");
      await expect(sheet).toBeHidden();

      await page.getByRole("button", { name: /Archivar Plan/ }).click();
      await expect(page.getByRole("alertdialog")).toBeVisible();
      await expectNoViolations(page, "dialog[open]");
    });

    test("the layers of friends have no accessibility violations", async ({ page, openScreen }) => {
      await openScreen("/amigos");
      const sheet = page.locator("dialog.yq-sheet[open]");

      await page.getByRole("button", { name: "Agregar", exact: true }).click();
      await expect(sheet.getByRole("img", { name: "Código QR de tu link" })).toBeVisible();
      await expect(sheet.getByRole("button", { name: /^Agregar a María/ })).toBeVisible();
      await expectNoViolations(page, "dialog[open]");
      await page.keyboard.press("Escape");
      await expect(sheet).toBeHidden();

      // Who asked, and who is already a friend.
      for (const [name, action] of [
        [/Regina/, "Aceptar"],
        [/Emiliano/, "Quitar de mis amigos"],
      ] as const) {
        await page.getByRole("button", { name }).first().click();
        await expect(sheet.getByRole("button", { name: action })).toBeVisible();
        await expectNoViolations(page, "dialog[open]");
        await sheet.getByRole("button", { name: /^Bloquear/ }).click();
        await expect(page.getByRole("alertdialog")).toBeVisible();
        await expectNoViolations(page, "[role=alertdialog]");
        await page.keyboard.press("Escape");
        await expect(page.getByRole("alertdialog")).toBeHidden();
        await page.keyboard.press("Escape");
        await expect(sheet).toBeHidden();
      }

      await openScreen("/planes");
      await page.getByRole("button", { name: /te invitó a/ }).click();
      await expect(sheet.getByRole("button", { name: "Unirme" })).toBeVisible();
      await expectNoViolations(page, "dialog[open]");
    });

    test("the layers of the expenses have no accessibility violations", async ({
      page,
      openScreen,
    }) => {
      await openScreen("/planes/[plan]");
      const layer = (name: string) => page.getByRole("dialog", { name, exact: true });

      await page.getByRole("button", { name: "Agregar gasto" }).click();
      const form = layer("Nuevo gasto");
      await form.getByRole("button", { name: "Guardar gasto" }).click();
      await expect(form.getByText("Escribe cuánto fue")).toBeVisible();
      await expectNoViolations(page, "dialog[open]");
      await form.getByLabel("Monto del gasto").fill("480.50");
      await form.getByLabel("¿En qué se fue?").fill("Gasolina");

      await form.getByRole("button", { name: /Cambiar quién pagó/ }).click();
      const payers = layer("¿Quién pagó?");
      await expect(payers).toBeVisible();
      await expectNoViolations(page, "dialog[open]");
      await payers.getByText("Varias", { exact: true }).click();
      await payers.getByLabel("Cuánto pagaste tú").fill("nada");
      await expectNoViolations(page, "dialog[open]");
      await payers.getByLabel("Cuánto pagaste tú").fill("200");
      await expectNoViolations(page, "dialog[open]");
      await payers.getByRole("button", { name: "Listo" }).click();

      await form.getByRole("button", { name: /Cambiar cómo se divide/ }).click();
      const split = layer("¿Cómo se divide?");
      for (const method of ["Iguales", "Artículos", "Montos", "Por %", "Porciones"]) {
        await split.getByText(method, { exact: true }).click();
        await expectNoViolations(page, "dialog[open]");
      }
      await page.keyboard.press("Escape");

      await form.getByRole("button", { name: /No se repite/ }).click();
      const repeat = layer("¿Se repite?");
      await expect(repeat).toBeVisible();
      await expectNoViolations(page, "dialog[open]");
      await repeat.getByText("Cada mes", { exact: true }).click();
      await expect(repeat.getByText(/Este gasto es el primero/)).toBeVisible();
      await expectNoViolations(page, "dialog[open]");
      await repeat.getByRole("button", { name: "Listo" }).click();
      await expect(form.getByRole("button", { name: /Se repite cada mes/ })).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(form).toBeHidden();

      await page.getByRole("button", { name: /Cabaña/ }).click();
      await expect(page.getByText("Lo registraste hoy")).toBeVisible();
      await expectNoViolations(page, "dialog[open]");
      await page.getByRole("button", { name: "Eliminar" }).click();
      await expect(page.getByRole("alertdialog")).toBeVisible();
      await expectNoViolations(page, "dialog[open]");

      await openScreen("/planes/[plan]/actividad");
      await page.getByRole("tab", { name: "Papelera" }).click();
      await page.getByRole("button", { name: /repetido/ }).click();
      await expect(page.getByRole("button", { name: "Restaurar" })).toBeVisible();
      await expectNoViolations(page);

      await openScreen("/planes");
      await page.getByRole("button", { name: "Agregar", exact: true }).click();
      await expectNoViolations(page);
      await page.getByRole("button", { name: "Agregar gasto" }).click();
      await expect(layer("¿En qué Plan?")).toBeVisible();
      await expectNoViolations(page, "dialog[open]");
    });

    test("the layers of the recurring expenses have no accessibility violations", async ({
      page,
      openScreen,
    }) => {
      await openScreen("/planes/[plan]");
      const layer = (name: string) => page.getByRole("dialog", { name, exact: true });

      await page.getByRole("button", { name: /^Tacos/ }).click();
      const link = layer("Tacos").getByRole("link", { name: /Se repite cada semana/ });
      await expect(link).toBeVisible();
      await expectNoViolations(page, "dialog[open]");
      await link.click();

      const section = page.getByRole("region", { name: "Gastos recurrentes" });
      await expect(section.getByRole("button", { name: /Gasolina/ })).toContainText("En pausa");
      await expectNoViolations(page, "#recurrentes");
      await section.getByRole("button", { name: /Gasolina/ }).click();
      await expect(layer("Gasolina").getByRole("button", { name: "Reanudar" })).toBeVisible();
      await expectNoViolations(page, "dialog[open]");
      await page.keyboard.press("Escape");

      await section.getByRole("button", { name: /Tacos/ }).click();
      await layer("Tacos").getByRole("button", { name: "Editar" }).click();
      const form = layer("Editar gasto recurrente");
      await expect(form.getByLabel("Siguiente vez")).toBeVisible();
      await expectNoViolations(page, "dialog[open]");
      await form.getByLabel("Siguiente vez").fill("2000-01-01");
      await form.getByRole("button", { name: "Guardar cambios" }).click();
      await expect(form.getByText(/Elige un día después de hoy/)).toBeVisible();
      await expectNoViolations(page, "dialog[open]");
    });

    test("the layers of the tickets have no accessibility violations", async ({
      page,
      openScreen,
    }) => {
      await openScreen("/planes/[plan]");
      const layer = (name: string) => page.getByRole("dialog", { name, exact: true });
      const scan = layer("Escanear ticket");
      const form = layer("Nuevo gasto");
      const split = layer("¿Cómo se divide?");
      const choose = async (kind: Parameters<typeof ticketPhoto>[1]) =>
        scan.locator('input[type="file"]').setInputFiles(await ticketPhoto(page, kind));

      await page.getByRole("button", { name: "Escanear", exact: true }).click();
      await expect(scan.getByText(/tickets este mes/)).toBeVisible();
      await expectNoViolations(page, "dialog[open]");
      await choose("busy");
      await expect(scan.getByRole("alert")).toContainText("muy ocupada");
      await expectNoViolations(page, "dialog[open]");
      await choose("doesNotAddUp");
      await expect(form.getByText(/Lo que leímos suma/)).toBeVisible();
      await expectNoViolations(page, "dialog[open]");

      await form.getByRole("button", { name: /Foto del ticket/ }).click();
      await expect(layer("Foto del ticket").getByRole("img")).toBeVisible();
      await expectNoViolations(page, "dialog[open]");
      await page.keyboard.press("Escape");

      await form.getByRole("button", { name: /en partes iguales/ }).click();
      await split.getByText("Artículos", { exact: true }).first().click();
      await split.getByRole("checkbox", { name: /Guacamole/ }).check();
      await expectNoViolations(page, "dialog[open]");
      await split.getByRole("button", { name: /Editar 3 × Tacos/ }).click();
      const item = layer("Editar artículo");
      await item.getByLabel("¿Qué fue?").fill("");
      await item.getByRole("button", { name: "Guardar artículo" }).click();
      await expect(item.getByText(/Escribe qué fue/)).toBeVisible();
      await expectNoViolations(page, "dialog[open]");
      await page.keyboard.press("Escape");
      await expect(item).toBeHidden();

      await split.getByRole("button", { name: "Editar descuento o propina" }).click();
      const bill = layer("Además de los artículos");
      await expect(bill.getByText(/Lo pusimos nosotros/)).toBeVisible();
      await expectNoViolations(page, "dialog[open]");
      await bill.getByLabel("Descuento").fill("diez");
      await bill.getByRole("button", { name: "Guardar" }).click();
      await expect(bill.getByText(/Ese monto no se entiende/)).toBeVisible();
      await expectNoViolations(page, "dialog[open]");
    });

    test("what is said about a ticket left halfway or repeated has no accessibility violations", async ({
      page,
    }) => {
      const { scan, form, choose, openScan } = await openNewPlan(page);
      await openScan();
      await choose("good");
      await expect(form.getByLabel("Monto del gasto")).toHaveValue("220");
      await form.getByRole("button", { name: "Cerrar" }).click();
      await expect(form).toBeHidden();
      await openScan();
      await expect(scan.getByText(/si continúas, no gastas otro escaneo/)).toBeVisible();
      await expectNoViolations(page, "dialog[open]");
      await scan.getByRole("button", { name: "Descartar y escanear otro" }).click();
      await expect(page.getByRole("alertdialog")).toBeVisible();
      await expectNoViolations(page, "dialog[open]");
      await page.getByRole("button", { name: "Conservarlo" }).click();
      await scan.getByRole("button", { name: "Continuar con este ticket" }).click();
      await form.getByRole("button", { name: "Guardar gasto" }).click();
      await expect(form).toBeHidden();

      await openScan();
      await expect(scan.getByRole("heading", { name: "¿Ya está aquí?" })).toBeVisible();
      await expectNoViolations(page, "dialog[open]");
      await choose("good");
      await expect(scan.getByText(/Todavía no usamos ningún escaneo/)).toBeVisible();
      await expectNoViolations(page, "dialog[open]");
      await scan.getByRole("button", { name: "Es otro, escanearlo" }).click();
      await expect(form.getByText(/Ya hay un gasto por el mismo monto/)).toBeVisible();
      await expectNoViolations(page, "dialog[open]");
    });

    test("the layers of the payments have no accessibility violations", async ({
      page,
      openScreen,
    }) => {
      await openScreen("/planes/[plan]?ver=saldos");
      const layer = (name: string | RegExp) => page.getByRole("dialog", { name });

      await page.getByRole("button", { name: /Tú Ver de dónde sale/ }).click();
      await expect(layer("Tus cuentas").getByText("Gasolina")).toBeVisible();
      await expectNoViolations(page, "dialog[open]");
      await page.keyboard.press("Escape");

      await page.getByRole("button", { name: /Luis Pérez te pagó/ }).click();
      await expect(layer("Luis Pérez te pagó").getByText("Confirmado")).toBeVisible();
      await expectNoViolations(page, "dialog[open]");
      await page.getByRole("button", { name: "Cancelar este pago" }).click();
      await expect(page.getByRole("alertdialog")).toBeVisible();
      await expectNoViolations(page, "dialog[open]");
      await page.keyboard.press("Escape");
      await page.keyboard.press("Escape");

      await page.getByRole("button", { name: /María .* te pagó/ }).click();
      await expect(layer(/María .* te pagó/).getByText("Por confirmar")).toBeVisible();
      await expectNoViolations(page, "dialog[open]");
      await page.keyboard.press("Escape");
      await page.getByRole("button", { name: "No me llegó" }).first().click();
      await expect(page.getByRole("alertdialog")).toBeVisible();
      await expectNoViolations(page, "dialog[open]");
      await page.keyboard.press("Escape");

      await page.getByRole("button", { name: "Registrar pago" }).click();
      const form = layer("Registrar pago");
      await form.getByLabel("Monto del pago").fill("nada");
      await expect(form.getByText("Ese monto no se entiende")).toBeVisible();
      await expectNoViolations(page, "dialog[open]");
      await form.getByRole("button", { name: /Cambiar quién pagó/ }).click();
      await layer("¿Quién pagó?").getByRole("button", { name: /María/ }).click();
      await expect(form.getByText(/ya hay un pago/)).toBeVisible();
      await expectNoViolations(page, "dialog[open]");
      await form.getByRole("button", { name: /Cambiar quién recibió/ }).click();
      await expect(layer("¿Quién recibió?")).toBeVisible();
      await expectNoViolations(page, "dialog[open]");
    });

    test("the layers of a sample Plan have no accessibility violations", async ({ page }) => {
      await page.goto("/diseno/planes");
      await page.getByRole("button", { name: "Agregar", exact: true }).click();
      await page.getByRole("button", { name: "Agregar gasto" }).click();
      await page.getByRole("button", { name: "Guardar gasto" }).click();
      await expect(page.getByText("Escribe cuánto fue")).toBeVisible();
      await expectNoViolations(page, "dialog[open]");

      await page.goto("/diseno/plan");
      await page.getByRole("tab", { name: "Saldos" }).click();
      await expectNoViolations(page);
      await page.getByRole("button", { name: "Registrar pago" }).click();
      await expect(page.getByRole("dialog", { name: "¿Quién te pagó?" })).toBeVisible();
      await expectNoViolations(page, "dialog[open]");
    });
  });
}

test.describe("text over the brand's gradient", () => {
  /**
   * axe cannot tell the color behind text on a gradient, so this measures it: it hides the text, takes
   * a picture of what is left behind each piece and returns the ones whose darkest-to-lightest ratio is
   * under WCAG AA (4.5:1, or 3:1 for large text) for the lightest 5 % of the pixels.
   */
  async function faintText(page: Page, scope: Locator) {
    await settle(page);
    await scope.scrollIntoViewIfNeeded();
    const texts = await scope.evaluate((root) => {
      const found: { name: string; large: boolean; box: DOMRect }[] = [];
      for (const element of root.querySelectorAll<HTMLElement>("*")) {
        const hasText = [...element.childNodes].some(
          (node) => node.nodeType === Node.TEXT_NODE && node.textContent?.trim(),
        );
        // The button of the party is cream, and axe can measure that one. An emoji has its own colors.
        if (!hasText || element.closest(".sr-only, .yq-roll, .yq-plan-emoji, button")) continue;
        const style = getComputedStyle(element);
        const size = parseFloat(style.fontSize);
        const range = document.createRange();
        range.selectNodeContents(element);
        found.push({
          name: element.textContent?.trim() ?? "",
          large: size >= 24 || (size >= 18.66 && Number(style.fontWeight) >= 700),
          box: range.getBoundingClientRect().toJSON() as DOMRect,
        });
      }
      const amount = root.querySelector(".yq-roll");
      if (amount) {
        const box = amount.getBoundingClientRect().toJSON() as DOMRect;
        found.push({ name: "amount", large: true, box });
      }
      return found;
    });

    const hide = await page.addStyleTag({
      content: "* { color: transparent !important } .yq-party svg { visibility: hidden }",
    });
    const faint: string[] = [];
    for (const { name, large, box } of texts) {
      const picture = await page.screenshot({ clip: box, scale: "css" });
      const ratio = await page.evaluate(async (base64) => {
        const bytes = Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
        const image = await createImageBitmap(new Blob([bytes], { type: "image/png" }));
        const context = Object.assign(document.createElement("canvas"), {
          width: image.width,
          height: image.height,
        }).getContext("2d");
        if (!context) throw new Error("no 2d canvas");
        context.drawImage(image, 0, 0);
        const { data } = context.getImageData(0, 0, image.width, image.height);
        const linear = (value = 0) => {
          const channel = value / 255;
          return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
        };
        const luminances: number[] = [];
        for (let i = 0; i < data.length; i += 4) {
          luminances.push(
            0.2126 * linear(data[i]) + 0.7152 * linear(data[i + 1]) + 0.0722 * linear(data[i + 2]),
          );
        }
        luminances.sort((a, b) => a - b);
        const light = luminances[Math.floor(luminances.length * 0.95)] ?? 1;
        return 1.05 / (light + 0.05); // the text is white
      }, picture.toString("base64"));
      if (ratio < (large ? 3 : 4.5)) faint.push(`"${name}" ${ratio.toFixed(2)}:1`);
    }
    await hide.evaluate((style) => (style as Element).remove());
    return { measured: texts.length, faint };
  }

  test.beforeEach(async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
  });

  test("reads well on the main card", async ({ page }) => {
    await page.goto("/diseno/planes");
    expect(await faintText(page, page.locator(".yq-hero"))).toEqual({ measured: 4, faint: [] });
  });

  test("reads well on every color of the Plans' cards", async ({ page }) => {
    await page.goto("/diseno");
    const cards = page.locator("a").filter({ has: page.locator(".yq-plan-face") });
    await expect(cards).toHaveCount(3);
    const found: string[] = [];
    for (const card of await cards.all()) {
      const { measured, faint } = await faintText(page, card);
      expect(measured).toBe(5);
      found.push(...faint);
    }
    expect(found).toEqual([]);
  });

  test("reads well on the celebration", async ({ page }) => {
    await page.goto("/diseno");
    await page.getByRole("button", { name: "Ver ¡Ya quedaron!" }).click();
    await expect(page.getByRole("button", { name: "Listo" })).toBeVisible();
    const { measured, faint } = await faintText(page, page.locator("dialog.yq-party"));
    expect(measured).toBeGreaterThanOrEqual(3);
    expect(faint).toEqual([]);
  });
});

test.describe("touch targets", () => {
  /**
   * Looks for controls whose reach is under 44 × 44 px. It asks the browser what a finger would hit
   * 22 px away from the center in each direction, so a label that toggles its checkbox counts and a
   * control covered by another one does not. Links inside a sentence are exempt, as in WCAG 2.5.8.
   */
  async function smallTargets(page: Page) {
    return page.evaluate(() => {
      const REACH = 21.5;
      const controls = document.querySelectorAll<HTMLElement>(
        "a[href], button, input, select, textarea, [role='tab'], [role='switch']",
      );
      const small: string[] = [];

      for (const control of controls) {
        const style = getComputedStyle(control);
        const isInlineLink = control.tagName === "A" && style.display === "inline";
        if (isInlineLink || control.matches(":disabled") || !control.checkVisibility()) continue;
        // The skip link waits outside the screen until it gets focus.
        if (control.getAttribute("href") === "#contenido") continue;

        // Checkboxes, radios and switches are toggled through their label; a text field by itself.
        const label =
          control.closest("label") ??
          (control.matches("[type='radio'], [type='checkbox']")
            ? (control as HTMLInputElement).labels?.[0]
            : undefined);
        const target = label ?? control;
        target.scrollIntoView({ block: "center", inline: "center", behavior: "instant" });

        const box = target.getBoundingClientRect();
        const x = box.left + box.width / 2;
        const y = box.top + box.height / 2;
        const reached = [
          [x - REACH, y],
          [x + REACH, y],
          [x, y - REACH],
          [x, y + REACH],
        ].every(([px = 0, py = 0]) => {
          const hit = document.elementFromPoint(px, py);
          return hit !== null && target.contains(hit);
        });
        if (!reached) {
          const name = control.getAttribute("aria-label") ?? target.textContent?.trim();
          small.push(
            `${control.tagName} "${name}" ${Math.round(box.width)}×${Math.round(box.height)}`,
          );
        }
      }
      return small;
    });
  }

  for (const path of SCREENS) {
    test(`every control in ${path} reaches 44 × 44 px`, async ({ page, openScreen }) => {
      await page.emulateMedia({ reducedMotion: "reduce" });
      await openScreen(path);
      await settle(page);
      expect(await smallTargets(page)).toEqual([]);
    });
  }
});

test("every control of the catalog shows when it has the keyboard focus", async ({
  page,
  browserName,
}) => {
  await page.goto("/diseno");
  // Read final styles at once: a ring that fades in would look unchanged on the first frame.
  await page.addStyleTag({ content: "*, *::before, *::after { transition: none !important; }" });

  const unseen: string[] = [];
  const seen = new Set<string>();
  for (;;) {
    await page.keyboard.press("Tab");
    const step = await page.evaluate(() => {
      const control = document.activeElement;
      if (!(control instanceof HTMLElement) || control === document.body) return null;

      const labels = control instanceof HTMLInputElement ? [...(control.labels ?? [])] : [];
      const parts = [control, ...labels, control.parentElement].filter((part) => part !== null);
      const look = () =>
        parts
          .map((part) => {
            const { outlineStyle, outlineWidth, outlineColor, boxShadow, borderColor } =
              getComputedStyle(part);
            return [outlineStyle, outlineWidth, outlineColor, boxShadow, borderColor].join();
          })
          .join("|");

      const focused = look();
      control.blur();
      const blurred = look();
      control.focus();

      const index = [...document.querySelectorAll("*")].indexOf(control);
      const name = control.getAttribute("aria-label") ?? control.textContent?.trim();
      return { key: `${index}`, name: `${control.tagName} "${name}"`, shows: focused !== blurred };
    });
    if (step === null || seen.has(step.key)) break;
    seen.add(step.key);
    if (!step.shows) unseen.push(step.name);
  }

  // Safari leaves links out of the Tab order unless the person turns them on in its settings.
  expect(seen.size).toBeGreaterThan(browserName === "webkit" ? 35 : 45);
  expect(unseen).toEqual([]);
});

// A browser that doubles the size of everything on a 360 px phone lays the page out in half the width.
// The breakpoints are in rem, so a doubled default font size takes the same path.
test.describe("with the text at 200 % on a 360 px phone", () => {
  test.use({ viewport: { width: 180, height: 370 }, deviceScaleFactor: 2 });

  async function textProblems(page: Page) {
    await settle(page);
    return page.evaluate(() => {
      const root = document.documentElement;
      const found: string[] = [];
      if (root.scrollWidth > root.clientWidth) {
        found.push(`scrolls sideways by ${root.scrollWidth - root.clientWidth} px`);
      }
      for (const element of document.querySelectorAll<HTMLElement>("body *")) {
        // Only its own text: each child is checked by itself, and some are only for screen readers.
        const own = [...element.childNodes]
          .filter((node) => node.nodeType === Node.TEXT_NODE && node.textContent?.trim())
          .map((node) => {
            const range = document.createRange();
            range.selectNode(node);
            return range.getBoundingClientRect();
          });
        if (
          own.length === 0 ||
          !element.checkVisibility() ||
          element.closest(".sr-only, .yq-roll")
        ) {
          continue;
        }
        const name = `"${element.textContent?.trim()}"`;
        const text = {
          left: Math.min(...own.map(({ left }) => left)),
          right: Math.max(...own.map(({ right }) => right)),
        };
        const box = element.getBoundingClientRect();
        const scroller = element.closest(".overflow-x-auto");
        if (!scroller && (text.left < -1 || text.right > root.clientWidth + 1)) {
          found.push(`${name} leaves the screen`);
        } else if (text.left < box.left - 1 || text.right > box.right + 1) {
          found.push(`${name} is wider than its box`);
        }
        // The card, pill or button drawn behind the text must hold all of it.
        let card: HTMLElement | null = element;
        while (card && getComputedStyle(card).backgroundColor === "rgba(0, 0, 0, 0)") {
          card = card.parentElement;
        }
        const edge = card?.getBoundingClientRect();
        if (!scroller && edge && (text.left < edge.left - 1 || text.right > edge.right + 1)) {
          found.push(`${name} leaves its card`);
        }
        // Text hidden by an ellipsis: on one line it overflows sideways, clamped lines downwards.
        const { overflowX, display } = getComputedStyle(element);
        if (
          overflowX === "hidden" &&
          display !== "inline" &&
          (element.scrollWidth > element.clientWidth + 1 ||
            element.scrollHeight > element.clientHeight + 4)
        ) {
          found.push(`${name} is cut`);
        }
      }
      return found;
    });
  }

  for (const path of SCREENS) {
    test(`${path} neither clips nor scrolls sideways`, async ({ page, openScreen }) => {
      await page.emulateMedia({ reducedMotion: "reduce" });
      await openScreen(path);
      expect(await textProblems(page)).toEqual([]);
    });
  }

  test("the sheets to scan and to split by item fit too", async ({ page, openScreen }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await openScreen("/planes/[plan]");
    await page.getByRole("button", { name: "Escanear", exact: true }).click();
    const scan = page.getByRole("dialog", { name: "Escanear ticket" });
    await expect(scan.getByText(/tickets este mes/)).toBeVisible();
    expect(await textProblems(page)).toEqual([]);
    await scan.locator('input[type="file"]').setInputFiles(await ticketPhoto(page, "doesNotAddUp"));
    const form = page.getByRole("dialog", { name: "Nuevo gasto" });
    await expect(form.getByText(/Lo que leímos suma/)).toBeVisible();
    expect(await textProblems(page)).toEqual([]);
    await form.getByRole("button", { name: /en partes iguales/ }).click();
    const split = page.getByRole("dialog", { name: "¿Cómo se divide?" });
    await split.getByText("Artículos", { exact: true }).first().click();
    await split.getByRole("checkbox", { name: /Guacamole/ }).check();
    expect(await textProblems(page)).toEqual([]);
    await split.getByRole("button", { name: /Editar 3 × Tacos/ }).click();
    await expect(page.getByRole("button", { name: "Separar en 3" })).toBeVisible();
    expect(await textProblems(page)).toEqual([]);
    await page.keyboard.press("Escape");
    await split.getByRole("button", { name: "Editar descuento o propina" }).click();
    const bill = page.getByRole("dialog", { name: "Además de los artículos" });
    await expect(bill.getByText(/Lo pusimos nosotros/)).toBeVisible();
    expect(await textProblems(page)).toEqual([]);
  });

  test("the sheets of friends and to invite fit too", async ({ page, openScreen }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    const sheet = page.locator("dialog.yq-sheet[open]");
    await openScreen("/amigos");
    await page.getByRole("button", { name: "Agregar", exact: true }).click();
    await expect(sheet.getByRole("img", { name: "Código QR de tu link" })).toBeVisible();
    expect(await textProblems(page)).toEqual([]);
    await page.keyboard.press("Escape");
    await expect(sheet).toBeHidden();
    await page.getByRole("button", { name: /^Regina/ }).click();
    await expect(sheet.getByRole("button", { name: "Aceptar" })).toBeVisible();
    expect(await textProblems(page)).toEqual([]);

    await openScreen("/planes");
    await page.getByRole("button", { name: /te invitó a/ }).click();
    await expect(sheet.getByRole("button", { name: "Unirme" })).toBeVisible();
    expect(await textProblems(page)).toEqual([]);

    await openScreen("/planes/[plan]/ajustes");
    await page.getByRole("button", { name: "Invitar", exact: true }).click();
    await expect(sheet.getByRole("listitem")).toHaveCount(3);
    expect(await textProblems(page)).toEqual([]);
    await sheet.getByRole("button", { name: /Invitar a tus amigos/ }).click();
    await expect(sheet.getByText("Invitación enviada")).toBeVisible();
    expect(await textProblems(page)).toEqual([]);
    await sheet.getByRole("button", { name: "Invitar a Renata" }).click();
    await expect(sheet.getByRole("button", { name: "Mandar invitación" })).toBeVisible();
    expect(await textProblems(page)).toEqual([]);
  });

  test("what is said about a ticket left halfway or repeated fits too", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    const { scan, form, choose, openScan } = await openNewPlan(page);
    // On so little screen, the hint of a new Plan covers what is under it until it is closed.
    await page.getByRole("button", { name: "Cerrar la pista" }).click();
    await openScan();
    await choose("good");
    await expect(form.getByLabel("Monto del gasto")).toHaveValue("220");
    await form.getByRole("button", { name: "Cerrar" }).click();
    await expect(form).toBeHidden();
    await openScan();
    await expect(scan.getByRole("heading", { name: "Tacos Don Beto" })).toBeVisible();
    expect(await textProblems(page)).toEqual([]);
    await scan.getByRole("button", { name: "Continuar con este ticket" }).click();
    await form.getByRole("button", { name: "Guardar gasto" }).click();
    await expect(form).toBeHidden();
    // Without the notice that it was saved, which covers half of so little screen.
    await page.reload();
    await openScan();
    await choose("good");
    await expect(scan.getByText(/Todavía no usamos ningún escaneo/)).toBeVisible();
    expect(await textProblems(page)).toEqual([]);
    await scan.getByRole("button", { name: "Es otro, escanearlo" }).click();
    await expect(form.getByText(/Ya hay un gasto por el mismo monto/)).toBeVisible();
    expect(await textProblems(page)).toEqual([]);
  });

  test("what is said when the files of a page do not arrive fits too", async ({ page }) => {
    for (const files of [/\/_next\/static\/.*\.css/, /\/_next\/static\/.*\.js/]) {
      await page.route(files, (route) => route.fulfill({ status: 404, body: "" }));
      await page.goto("/entrar", { waitUntil: "commit" });
      const retry = page.locator("#yq-late").getByRole("button", { name: "Reintentar" });
      await expect(retry).toBeVisible();
      await expect(retry).toBeInViewport({ ratio: 1 });
      expect(await textProblems(page)).toEqual([]);
      await expectNoViolations(page, "#yq-late");
      await page.unroute(files);
    }
  });
});
