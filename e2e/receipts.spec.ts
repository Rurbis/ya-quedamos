import type { Locator, Page } from "@playwright/test";
import { createPerson, type Device } from "./accounts";
import { expect, skipEntrance, test } from "./helpers";
import { callDatabase, daysAgo, joinPlan, newExpense, newPlan, readExpenses } from "./plans";
import { ticketPhoto } from "./tickets";

// SPEC-receipts.md §7. The AI is e2e/fake-ai.ts. Who may do what, the limits and the math are tested
// in supabase/tests/receipts.test.sql.

test.beforeEach(async ({ page }) => {
  await skipEntrance(page);
});

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const sheet = (page: Page, name: string) => page.getByRole("dialog", { name, exact: true });
const NOTICE = "Esta información fue leída por inteligencia artificial y puede contener errores";

/** A Plan with the person and friends without an account, already open. */
async function openPlan(page: Page, ana: Device, ...friends: string[]) {
  const id = await newPlan(ana);
  for (const name of friends) {
    await callDatabase(ana.client.rpc("add_pending_member", { plan_id: id, name }));
  }
  await ana.enter(page.context());
  await page.goto(`/planes/${id}`);
  await expect(button(page, "Agregar gasto")).toBeVisible();
  return id;
}

async function choosePhoto(layer: Locator, kind: Parameters<typeof ticketPhoto>[1]) {
  await layer.locator('input[type="file"]').setInputFiles(await ticketPhoto(layer.page(), kind));
}

/** How many tickets that are not an expense yet are kept on this device. */
const countKept = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<number>((resolve, reject) => {
        const opening = indexedDB.open("ya-quedamos");
        opening.onerror = () => reject(opening.error);
        opening.onsuccess = () => {
          const database = opening.result;
          const all = database
            .transaction("unsaved-tickets")
            .objectStore("unsaved-tickets")
            .count();
          all.onsuccess = () => {
            database.close();
            resolve(all.result);
          };
        };
      }),
  );

/** How many photos were sent to the AI. */
function countReadings(page: Page) {
  const readings = { count: 0 };
  page.on("request", (request) => {
    if (request.url().includes("/api/receipts/scan?")) readings.count += 1;
  });
  return readings;
}

/** What the bill says next to a word, e.g. "$20.00" for "Propina". */
const billLine = (split: Locator, name: string) =>
  split
    .getByText(name, { exact: true })
    .and(split.locator("dt"))
    .locator("xpath=following-sibling::dd");

/** Who the items that are touched next belong to. */
const choosePerson = (split: Locator, name: string) =>
  split
    .getByRole("group", { name: "¿De quién es lo que vas a tocar?" })
    .getByText(name, { exact: true })
    .click();

const readTickets = async ({ client }: Device, planId: string) => {
  const [rows, files] = await Promise.all([
    callDatabase(client.from("expenses").select("receipt_path").eq("plan_id", planId)),
    client.storage.from("receipts").list(planId),
  ]);
  return {
    expenses: rows.map(({ receipt_path }) => receipt_path),
    photos: (files.data ?? []).map(({ name }) => `${planId}/${name}`),
  };
};

test("a ticket becomes an expense where each person pays for what they had", async ({
  page,
  hasTouch,
}) => {
  const errors: string[] = [];
  page.on("pageerror", ({ message }) => errors.push(message));
  const ana = await createPerson("Ana");
  const id = await openPlan(page, ana, "Luis", "Sofía");

  await button(page, "Escanear").click();
  const scan = sheet(page, "Escanear ticket");
  await expect(scan.getByText("Te quedan 30 de 30 tickets este mes.")).toBeVisible();
  // Only what is held in the hand has a camera to point at a ticket.
  await expect(scan.getByRole("button", { name: "Tomar foto" })).toHaveCount(hasTouch ? 1 : 0);
  await expect(scan.getByRole("button", { name: "Elegir una foto" })).toHaveCount(1);
  const asked = page.waitForRequest("**/api/receipts/scan?*");
  await choosePhoto(scan, "good");
  await expect(scan.getByText("Leyendo el ticket…")).toBeVisible();
  // In parts, so that the AI sees the letters larger.
  expect(new URL((await asked).url()).searchParams.get("sizes")).toMatch(/^\d+,\d+$/);

  const form = sheet(page, "Nuevo gasto");
  await expect(form.getByText(NOTICE)).toBeVisible();
  await expect(form.getByLabel("Monto del gasto")).toHaveValue("220");
  await expect(form.getByLabel("¿En qué se fue?")).toHaveValue("Tacos Don Beto");
  await expect(form.getByRole("radio", { name: "Comida" })).toBeChecked();
  await expect(form.getByLabel("Fecha")).toHaveValue("2026-12-18");
  // Nothing is saved until somebody says so.
  expect(await readTickets(ana, id)).toEqual({ expenses: [], photos: [] });

  await form.getByRole("button", { name: /Toca para dividir por artículo/ }).click();
  const split = sheet(page, "¿Cómo se divide?");
  await split.getByText("Artículos", { exact: true }).first().click();
  await expect(split.getByText("Falta decir quién pidió 3 artículos")).toBeVisible();
  await expect(billLine(split, "Propina")).toHaveText("$20.00");
  await split.getByRole("checkbox", { name: /Guacamole/ }).check();
  await choosePerson(split, "Luis");
  await split.getByRole("checkbox", { name: /Guacamole/ }).check();
  await split.getByRole("checkbox", { name: /Tacos al pastor/ }).check();
  await expect(split.getByText("Luis y tú")).toBeVisible();
  // Their share of the tip is already in: (45 + 75) + 10 %.
  await expect(split.getByRole("radio", { name: /Luis/ })).toBeChecked();
  await expect(split.getByText("$132.00")).toBeVisible();

  // It cannot be saved halfway: the button leads back to what is missing.
  await split.getByRole("button", { name: "Listo" }).click();
  await form.getByRole("button", { name: "Guardar gasto" }).click();
  await split.getByRole("button", { name: "Lo que falta, entre todos" }).click();
  await expect(split.getByText("3 artículos entre 3 personas")).toBeVisible();
  for (const part of ["$62.33", "$144.84", "$12.83"]) {
    await expect(split.getByText(part)).toBeVisible();
  }
  await split.getByRole("button", { name: "Listo" }).click();
  await form.getByRole("button", { name: "Guardar gasto" }).click();
  await expect(form).toBeHidden();

  expect(await readExpenses(ana, id)).toMatchObject([
    {
      description: "Tacos Don Beto",
      amount_minor: 22_000,
      category: "food",
      spent_on: "2026-12-18",
      split_method: "items",
      parts: [6_233, 14_484, 1_283],
    },
  ]);
  const { expenses, photos } = await readTickets(ana, id);
  expect(photos).toHaveLength(1);
  expect(expenses).toEqual(photos);

  await page.getByRole("button", { name: /Tacos Don Beto/ }).click();
  const details = sheet(page, "Tacos Don Beto");
  await expect(details.getByText("3 × Tacos al pastor")).toBeVisible();
  await details.getByRole("button", { name: /Foto del ticket/ }).click();
  const photo = sheet(page, "Foto del ticket").getByRole("img", {
    name: "El ticket de este gasto",
  });
  await expect(photo).toBeVisible();
  await expect
    .poll(() => photo.evaluate((image: HTMLImageElement) => image.naturalWidth))
    .toBe(600);

  // One less this month.
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  await button(page, "Escanear").click();
  await expect(scan.getByText("Te quedan 29 de 30 tickets este mes.")).toBeVisible();
  expect(errors).toEqual([]);
});

test("what does not add up is said next to where it is fixed", async ({ page }) => {
  const ana = await createPerson("Ana");
  const id = await openPlan(page, ana, "Luis");
  await button(page, "Escanear").click();
  await choosePhoto(sheet(page, "Escanear ticket"), "doesNotAddUp");

  const form = sheet(page, "Nuevo gasto");
  const off = form.getByText("Lo que leímos suma $220.00, pero el total dice $320.00.");
  await expect(off).toBeVisible();
  await expect(form.getByText("El nombre del lugar no se leía bien.")).toBeVisible();
  await expect(form.getByText("Revisa los artículos y sus precios.")).toBeVisible();
  await expect(form.getByText(/El ticket dice que fue el 1 de enero de 2099/)).toBeVisible();
  await expect(form.getByLabel("Fecha")).toHaveValue(daysAgo(0));

  // Each warning goes away when its part is fixed; the one about the AI stays.
  await form.getByLabel("Monto del gasto").fill("220");
  await expect(off).toBeHidden();
  await form.getByLabel("¿En qué se fue?").fill("Cena");
  await expect(form.getByText("El nombre del lugar no se leía bien.")).toBeHidden();
  await expect(form.getByText(NOTICE)).toBeVisible();
  await form.getByRole("button", { name: "Guardar gasto" }).click();
  await expect(form).toBeHidden();
  // The items that nobody used are not kept.
  expect(await readExpenses(ana, id)).toMatchObject([
    { description: "Cena", amount_minor: 22_000, split_method: "equal" },
  ]);
});

test("the AI looks again by itself when it does not add up", async ({ page }) => {
  await openPlan(page, await createPerson("Ana"), "Luis");
  await button(page, "Escanear").click();
  await choosePhoto(sheet(page, "Escanear ticket"), "misread");

  const form = sheet(page, "Nuevo gasto");
  await expect(form.getByText(NOTICE)).toBeVisible();
  await expect(form.getByLabel("Monto del gasto")).toHaveValue("220");
  await expect(form.getByText(/Lo que leímos suma/)).toBeHidden();
});

test("when the AI cannot read it, the photo is not lost", async ({ page }) => {
  const ana = await createPerson("Ana");
  const id = await openPlan(page, ana, "Luis");
  await button(page, "Escanear").click();
  const scan = sheet(page, "Escanear ticket");
  await choosePhoto(scan, "busy");
  await expect(scan.getByRole("alert")).toContainText("La IA está muy ocupada");
  await button(page, "Intentar otra vez").click();
  await expect(scan.getByText("Leyendo el ticket…")).toBeVisible();
  await expect(scan.getByRole("alert")).toContainText("La IA está muy ocupada");
  await choosePhoto(scan, "notATicket");
  await expect(scan.getByRole("alert")).toContainText("No encontramos un ticket en la foto");
  await button(page, "Anotarlo a mano").click();

  const form = sheet(page, "Nuevo gasto");
  await expect(form.getByLabel("Monto del gasto")).toBeFocused();
  await expect(form.getByText(NOTICE)).toBeHidden();
  await form.getByLabel("Monto del gasto").fill("80");
  await form.getByRole("button", { name: "Guardar gasto" }).click();
  await expect(form).toBeHidden();
  const { expenses, photos } = await readTickets(ana, id);
  expect(photos).toHaveLength(1);
  expect(expenses).toEqual(photos);

  // Only a photo that was not a ticket counts: a busy AI is nobody's fault.
  await button(page, "Escanear").click();
  await expect(scan.getByText("Te quedan 29 de 30 tickets este mes.")).toBeVisible();
});

test("reading can be cancelled, and then nothing is kept", async ({ page }) => {
  await openPlan(page, await createPerson("Ana"), "Luis");
  await button(page, "Escanear").click();
  const scan = sheet(page, "Escanear ticket");
  // It would take forever.
  await page.route("**/api/receipts/scan?*", () => undefined);
  await choosePhoto(scan, "good");
  await button(page, "Cancelar").click();
  await expect(scan.getByText(/Acomoda el ticket completo/)).toBeVisible();
  await scan.getByRole("button", { name: "Cerrar" }).click();
  await button(page, "Escanear").click();
  await expect(scan.getByText(/Acomoda el ticket completo/)).toBeVisible();
});

test("a ticket closed halfway waits as a draft, even if the app closes", async ({ page }) => {
  const ana = await createPerson("Ana");
  const id = await openPlan(page, ana, "Luis");
  const readings = countReadings(page);
  await button(page, "Escanear").click();
  const scan = sheet(page, "Escanear ticket");
  await choosePhoto(scan, "good");
  const form = sheet(page, "Nuevo gasto");
  await expect(form.getByText(NOTICE)).toBeVisible();
  await form.getByLabel("¿En qué se fue?").fill("Cena del viernes");
  await form.getByRole("button", { name: "Cerrar" }).click();
  await expect(form).toBeHidden();
  await expect(page.getByText("Tu ticket quedó como borrador")).toBeVisible();

  // What is added by hand has nothing to do with it.
  await button(page, "Agregar gasto").click();
  await expect(form.getByLabel("¿En qué se fue?")).toHaveValue("");
  await form.getByRole("button", { name: "Cerrar" }).click();

  await page.reload();
  await button(page, "Escanear").click();
  await expect(scan.getByRole("heading", { name: "Cena del viernes" })).toBeVisible();
  await expect(scan.getByText("$220.00")).toBeVisible();
  await expect(scan.getByRole("img", { name: /que dejaste a medias/ })).toBeVisible();
  await expect(scan.getByText(/si continúas, no gastas otro escaneo/)).toBeVisible();
  await button(page, "Continuar con este ticket").click();
  await expect(form.getByText(NOTICE)).toBeVisible();
  await expect(form.getByLabel("¿En qué se fue?")).toHaveValue("Cena del viernes");
  await expect(form.getByLabel("Monto del gasto")).toHaveValue("220");
  await expect(form.getByLabel("Fecha")).toHaveValue("2026-12-18");
  await expect(form.getByRole("button", { name: /Toca para dividir por artículo/ })).toBeVisible();
  await expect(button(page, "Llenar el gasto con IA")).toBeHidden();

  // Closing the app gives no warning: what was typed is already kept.
  await form.getByLabel("Nota").fill("Cumpleaños de Luis");
  await page.waitForTimeout(600);
  await page.reload();
  await button(page, "Escanear").click();
  await button(page, "Continuar con este ticket").click();
  await expect(form.getByLabel("Nota")).toHaveValue("Cumpleaños de Luis");
  await form.getByRole("button", { name: "Guardar gasto" }).click();
  await expect(form).toBeHidden();

  expect(await readExpenses(ana, id)).toMatchObject([
    { description: "Cena del viernes", amount_minor: 22_000 },
  ]);
  const { expenses, photos } = await readTickets(ana, id);
  expect(photos).toHaveLength(1);
  expect(expenses).toEqual(photos);
  expect(readings.count).toBe(1);
  await button(page, "Escanear").click();
  await expect(scan.getByText("Te quedan 29 de 30 tickets este mes.")).toBeVisible();
});

test("closing the sheet while it reads does not waste the reading", async ({ page }) => {
  // It does not go faster than the hand that closes it. It waits inside the page because, with a route,
  // the WebKit of Playwright sometimes sends the photo empty.
  await page.addInitScript(() => {
    const send = window.fetch;
    const closed = new Promise((resolve) => window.addEventListener("test:closed", resolve));
    window.fetch = async (...request) => {
      const [to] = request;
      const url = to instanceof Request ? to.url : String(to);
      if (url.includes("/rpc/find_same_ticket")) await closed;
      return send(...request);
    };
  });
  await openPlan(page, await createPerson("Ana"), "Luis");
  const readings = countReadings(page);
  await button(page, "Escanear").click();
  const scan = sheet(page, "Escanear ticket");
  await choosePhoto(scan, "good");
  await expect(scan.getByText("Leyendo el ticket…")).toBeVisible();
  await scan.getByRole("button", { name: "Cerrar" }).click();
  await expect(page.getByText("Seguimos leyendo tu ticket")).toBeVisible();
  await page.evaluate(() => window.dispatchEvent(new Event("test:closed")));
  await expect(page.getByText("Tu ticket ya está leído")).toBeVisible();
  await expect(sheet(page, "Nuevo gasto")).toBeHidden();

  await button(page, "Escanear").click();
  await expect(scan.getByRole("heading", { name: "Tacos Don Beto" })).toBeVisible();
  await button(page, "Continuar con este ticket").click();
  await expect(sheet(page, "Nuevo gasto").getByLabel("Monto del gasto")).toHaveValue("220");
  expect(readings.count).toBe(1);
});

test("a photo that was not read yet is read when they come back", async ({ page }) => {
  await openPlan(page, await createPerson("Ana"), "Luis");
  await button(page, "Escanear").click();
  const scan = sheet(page, "Escanear ticket");
  // The app closes before the answer comes.
  await page.route("**/api/receipts/scan?*", () => undefined);
  await choosePhoto(scan, "good");
  await expect(scan.getByText("Leyendo el ticket…")).toBeVisible();
  await expect.poll(() => countKept(page)).toBe(1);
  await page.reload();
  await page.unroute("**/api/receipts/scan?*");
  await button(page, "Escanear").click();
  await expect(scan.getByText(/Todavía no se lee/)).toBeVisible();
  await button(page, "Continuar con este ticket").click();
  await expect(sheet(page, "Nuevo gasto").getByLabel("Monto del gasto")).toHaveValue("220");
});

test("a draft is discarded only after a warning, and signing out erases it", async ({ page }) => {
  await openPlan(page, await createPerson("Ana"), "Luis");
  const scan = sheet(page, "Escanear ticket");
  const form = sheet(page, "Nuevo gasto");
  async function leaveOne() {
    await choosePhoto(scan, "good");
    await expect(form.getByText(NOTICE)).toBeVisible();
    await form.getByRole("button", { name: "Cerrar" }).click();
    await expect(form).toBeHidden();
    await button(page, "Escanear").click();
    await expect(button(page, "Continuar con este ticket")).toBeVisible();
  }
  await button(page, "Escanear").click();
  await leaveOne();
  await scan.getByRole("button", { name: "Descartar y escanear otro" }).click();
  const warning = page.getByRole("alertdialog", { name: "¿Descartar el borrador?" });
  await expect(warning).toContainText("El escaneo de ese ticket ya se usó y no se recupera.");
  await warning.getByRole("button", { name: "Conservarlo" }).click();
  await expect(scan.getByRole("heading", { name: "Tacos Don Beto" })).toBeVisible();
  await scan.getByRole("button", { name: "Descartar y escanear otro" }).click();
  await warning.getByRole("button", { name: "Descartar y escanear otro" }).click();
  await expect(scan.getByText("Te quedan 29 de 30 tickets este mes.")).toBeVisible();

  await leaveOne();
  await page.goto("/ajustes");
  await page.getByRole("button", { name: /Cerrar sesión/ }).click();
  const leave = sheet(page, "Cerrar sesión");
  await expect(leave.getByText(/menos el ticket que dejaste a medias/)).toBeVisible();
  await leave.getByRole("button", { name: "En este dispositivo" }).click();
  await expect(page).toHaveURL(/\/entrar/);
  expect(await countKept(page)).toBe(0);
});

test("the same photo is not read twice without saying so", async ({ page }) => {
  const ana = await createPerson("Ana");
  const luis = await createPerson("Luis");
  const id = await openPlan(page, ana);
  await joinPlan(ana, luis, id);
  await button(page, "Escanear").click();
  const scan = sheet(page, "Escanear ticket");
  const form = sheet(page, "Nuevo gasto");
  await choosePhoto(scan, "good");
  await form.getByRole("button", { name: "Guardar gasto" }).click();
  await expect(form).toBeHidden();

  // The other person has the same photo: it was sent to the group.
  await page.context().clearCookies();
  await luis.enter(page.context());
  await page.goto(`/planes/${id}`);
  const readings = countReadings(page);
  await button(page, "Escanear").click();
  // Another photo of that ticket could not be recognized: that is why the latest ones are listed.
  await expect(scan.getByRole("heading", { name: "¿Ya está aquí?" })).toBeVisible();
  await expect(
    scan.getByRole("button", { name: /Tacos Don Beto.*Lo anotó Ana hoy/ }),
  ).toBeVisible();
  await choosePhoto(scan, "good");
  await expect(
    scan.getByRole("heading", { name: "Parece que este ticket ya está en el Plan" }),
  ).toBeVisible();
  await scan.getByRole("button", { name: /Tacos Don Beto/ }).click();
  const photo = sheet(page, "Foto del ticket");
  await expect(photo.getByRole("img", { name: "El ticket de este gasto" })).toBeVisible();
  await photo.getByRole("button", { name: "Cerrar" }).click();
  await scan.getByRole("button", { name: "Es el mismo, no escanear" }).click();
  await expect(scan).toBeHidden();
  expect(readings.count).toBe(0);

  // It was nothing to come back to, and whoever is sure can still scan it.
  await button(page, "Escanear").click();
  await choosePhoto(scan, "good");
  await scan.getByRole("button", { name: "Es otro, escanearlo" }).click();
  await expect(form.getByText(NOTICE)).toBeVisible();
  await expect(form.getByText(/Ya hay un gasto por el mismo monto/)).toBeVisible();
  await expect(
    form.getByRole("button", { name: /Tacos Don Beto.*Lo anotó Ana hoy/ }),
  ).toBeVisible();
  expect(readings.count).toBe(1);
  // Only while it looks like it.
  await form.getByLabel("Monto del gasto").fill("90");
  await expect(form.getByText(/Ya hay un gasto por el mismo monto/)).toBeHidden();
});

test("a ticket that takes long does not look stuck", async ({ page }) => {
  await page.clock.install();
  await openPlan(page, await createPerson("Ana"), "Luis");
  await button(page, "Escanear").click();
  const scan = sheet(page, "Escanear ticket");
  // It would take forever.
  await page.route("**/api/receipts/scan?*", () => undefined);
  await choosePhoto(scan, "good");
  const status = scan.getByRole("status");
  await expect(status).toHaveText("Leyendo el ticket…");
  await page.clock.fastForward(10_000);
  await expect(status).toHaveText("Sigue leyendo, un momento más…");

  // The next one starts over.
  await button(page, "Cancelar").click();
  await choosePhoto(scan, "good");
  await expect(status).toHaveText("Leyendo el ticket…");
});

test("without scans left, the photo goes straight to the expense", async ({ page }) => {
  await page.route("**/rpc/my_scans", (route) =>
    route.fulfill({ json: [{ remaining: 0, monthly: 30, refusal: null }] }),
  );
  await openPlan(page, await createPerson("Ana"), "Luis");
  await button(page, "Escanear").click();
  const scan = sheet(page, "Escanear ticket");
  await expect(scan.getByText(/Ya usaste tus tickets de este mes/)).toBeVisible();
  await choosePhoto(scan, "good");
  const form = sheet(page, "Nuevo gasto");
  await expect(form.getByRole("button", { name: /Foto del ticket/ })).toBeVisible();
  await expect(form.getByLabel("Monto del gasto")).toHaveValue("");

  // It asks again each time it opens: another month may have begun, and then the photo is read.
  await form.getByRole("button", { name: "Cerrar" }).click();
  await button(page, "Escanear").click();
  await scan.getByRole("button", { name: "Descartar y escanear otro" }).click();
  const warning = page.getByRole("alertdialog", { name: "¿Descartar el borrador?" });
  await expect(warning).toContainText("Se pierden la foto y lo que ya habías escrito.");
  await warning.getByRole("button", { name: "Descartar y escanear otro" }).click();
  await scan.getByRole("button", { name: "Cerrar" }).click();
  await page.unroute("**/rpc/my_scans");
  await button(page, "Escanear").click();
  await expect(scan.getByText("Te quedan 30 de 30 tickets este mes.")).toBeVisible();
});

test("the form of an expense also takes a photo and has it read", async ({ page }) => {
  await openPlan(page, await createPerson("Ana"), "Luis");
  await button(page, "Agregar gasto").click();
  const form = sheet(page, "Nuevo gasto");
  await form.getByLabel("Nota").fill("Cumpleaños de Luis");
  await choosePhoto(form, "good");
  await button(page, "Llenar el gasto con IA").click();
  await expect(form.getByRole("paragraph").filter({ hasText: NOTICE })).toBeFocused();
  await expect(form.getByLabel("Monto del gasto")).toHaveValue("220");
  await expect(form.getByLabel("Nota")).toHaveValue("Cumpleaños de Luis");
  await expect(button(page, "Llenar el gasto con IA")).toBeHidden();

  // Another photo can be read too.
  await form.getByRole("button", { name: /Foto del ticket/ }).click();
  await choosePhoto(form, "doesNotAddUp");
  await expect(sheet(page, "Foto del ticket")).toBeHidden();
  await button(page, "Llenar el gasto con IA").click();
  await expect(form.getByLabel("Monto del gasto")).toHaveValue("320");
});

test("filling in by hand with the AI also says what it would lose or repeat", async ({ page }) => {
  await openPlan(page, await createPerson("Ana"), "Luis");
  const scan = sheet(page, "Escanear ticket");
  const form = sheet(page, "Nuevo gasto");
  await button(page, "Escanear").click();
  await choosePhoto(scan, "good");
  await expect(form.getByText(NOTICE)).toBeVisible();
  await form.getByRole("button", { name: "Cerrar" }).click();

  // There is room for one draft in each Plan.
  await button(page, "Agregar gasto").click();
  await choosePhoto(form, "doesNotAddUp");
  await button(page, "Llenar el gasto con IA").click();
  const warning = page.getByRole("alertdialog", { name: "¿Descartar el borrador?" });
  await warning.getByRole("button", { name: "Conservarlo" }).click();
  await expect(form.getByLabel("Monto del gasto")).toHaveValue("");
  await button(page, "Llenar el gasto con IA").click();
  await warning.getByRole("button", { name: "Descartar y leer este" }).click();
  await expect(form.getByLabel("Monto del gasto")).toHaveValue("320");
  await form.getByRole("button", { name: "Guardar gasto" }).click();
  await expect(form).toBeHidden();
  await button(page, "Escanear").click();
  await expect(scan.getByText(/Acomoda el ticket completo/)).toBeVisible();
  await scan.getByRole("button", { name: "Cerrar" }).click();

  // The same photo again.
  await button(page, "Agregar gasto").click();
  await choosePhoto(form, "doesNotAddUp");
  await button(page, "Llenar el gasto con IA").click();
  await expect(form.getByText(/Parece que este ticket ya está en el Plan/)).toBeVisible();
  await expect(form.getByLabel("Monto del gasto")).toHaveValue("");
  await button(page, "Es otro, llenarlo con IA").click();
  await expect(form.getByLabel("Monto del gasto")).toHaveValue("320");
});

test("the photo of an expense is added, changed and removed for real", async ({ page }) => {
  const ana = await createPerson("Ana");
  const id = await openPlan(page, ana, "Luis");
  await newExpense(ana, id, { description: "Súper" });
  await page.reload();
  await page.getByRole("button", { name: /Súper/ }).click();
  const details = sheet(page, "Súper");
  const form = sheet(page, "Editar gasto");
  const photo = sheet(page, "Foto del ticket");

  async function edit(change: () => Promise<void>) {
    await details.getByRole("button", { name: "Editar" }).click();
    await change();
    await form.getByRole("button", { name: "Guardar cambios" }).click();
    await expect(form).toBeHidden();
    const { expenses, photos } = await readTickets(ana, id);
    expect(expenses).toEqual([photos[0] ?? null]);
    return photos;
  }

  await edit(async () => {
    await expect(form.getByRole("button", { name: /Agregar foto del ticket/ })).toBeVisible();
    await choosePhoto(form, "good");
  });
  const first = await readTickets(ana, id);
  await expect(details.getByRole("button", { name: /Foto del ticket/ })).toBeVisible();

  const second = await edit(async () => {
    await form.getByRole("button", { name: /Foto del ticket/ }).click();
    await choosePhoto(form, "busy");
    await expect(photo).toBeHidden();
  });
  expect(second).toHaveLength(1);
  expect(second).not.toEqual(first.photos);

  const none = await edit(async () => {
    await form.getByRole("button", { name: /Foto del ticket/ }).click();
    await photo.getByRole("button", { name: "Quitar foto" }).click();
    await expect(photo).toBeHidden();
  });
  expect(none).toEqual([]);
  await expect(details.getByRole("button", { name: /Foto del ticket/ })).toBeHidden();
});

test("items are also written by hand, and separated when several people had one each", async ({
  page,
}) => {
  const ana = await createPerson("Ana");
  const id = await openPlan(page, ana, "Luis");
  await button(page, "Agregar gasto").click();
  const form = sheet(page, "Nuevo gasto");
  await form.getByLabel("¿En qué se fue?").fill("Cena");
  await form.getByRole("button", { name: /Cambiar cómo se divide/ }).click();
  const split = sheet(page, "¿Cómo se divide?");
  await split.getByText("Artículos", { exact: true }).first().click();
  await expect(split.getByText(/Escribe lo que hubo en la cuenta/)).toBeVisible();

  await split.getByRole("button", { name: "Agregar artículo" }).click();
  const item = sheet(page, "Agregar artículo");
  await item.getByRole("button", { name: "Agregar", exact: true }).click();
  await expect(item.getByText("Escribe qué fue, por ejemplo Tacos")).toBeVisible();
  await item.getByLabel("¿Qué fue?").fill("2 x Cerveza");
  await item.getByLabel("¿Cuánto costó?").fill("90");
  await item.getByLabel("¿Cuánto costó?").press("Enter");
  await expect(item).toBeHidden();
  await expect(split.getByRole("checkbox", { name: /Cerveza/ })).toBeChecked();

  await split.getByRole("button", { name: "Editar 2 x Cerveza" }).click();
  await sheet(page, "Editar artículo").getByRole("button", { name: "Separar en 2" }).click();
  await expect(split.getByRole("checkbox", { name: /Cerveza/ })).toHaveCount(2);
  await split
    .getByRole("checkbox", { name: /Cerveza/ })
    .first()
    .uncheck();
  await choosePerson(split, "Luis");
  await split.getByRole("checkbox", { name: /¿Quién lo pidió\?/ }).check();

  await split.getByRole("button", { name: "Agregar artículo" }).click();
  await item.getByLabel("¿Qué fue?").fill("Papas");
  await item.getByLabel("¿Cuánto costó?").fill("35.50");
  await item.getByRole("button", { name: "Agregar", exact: true }).click();
  await split.getByRole("button", { name: "Editar Papas" }).click();
  const papas = sheet(page, "Editar artículo");
  await papas.getByRole("checkbox", { name: "Tú" }).check();
  await papas.getByRole("button", { name: "Guardar artículo" }).click();
  await split.getByRole("button", { name: "Usar $125.50 como total" }).click();
  await expect(split.getByText("3 artículos entre 2 personas")).toBeVisible();
  await split.getByRole("button", { name: "Listo" }).click();

  await expect(form.getByLabel("Monto del gasto")).toHaveValue("125.50");
  await form.getByRole("button", { name: "Guardar gasto" }).click();
  await expect(form).toBeHidden();
  expect(await readExpenses(ana, id)).toMatchObject([
    { amount_minor: 12_550, split_method: "items", parts: [6_275, 6_275] },
  ]);

  // Later, one of the items turns out to be wrong.
  await page.getByRole("button", { name: /Cena/ }).click();
  await button(page, "Editar").click();
  await sheet(page, "Editar gasto")
    .getByRole("button", { name: /por artículo/ })
    .click();
  await split.getByRole("button", { name: "Editar Papas" }).click();
  await papas.getByRole("button", { name: "Quitar artículo" }).click();
  await split.getByRole("button", { name: "Usar $90.00 como total" }).click();
  await split.getByRole("button", { name: "Listo" }).click();
  await button(page, "Guardar cambios").click();
  await expect(sheet(page, "Editar gasto")).toBeHidden();
  expect(await readExpenses(ana, id)).toMatchObject([
    { amount_minor: 9_000, parts: [4_500, 4_500] },
  ]);
});

test("a discount that the AI took for something bought can be corrected", async ({ page }) => {
  const ana = await createPerson("Ana");
  const id = await openPlan(page, ana, "Luis");
  await button(page, "Escanear").click();
  await choosePhoto(sheet(page, "Escanear ticket"), "withDiscount");
  const form = sheet(page, "Nuevo gasto");
  await expect(form.getByText(/suma \$90\.50, pero el total dice \$110\.50/)).toBeVisible();
  await form.getByRole("button", { name: /en partes iguales/ }).click();
  const split = sheet(page, "¿Cómo se divide?");
  await split.getByText("Artículos", { exact: true }).first().click();
  await expect(billLine(split, "Propina, impuestos y otros")).toHaveText("$20.00");

  // The two bottles cost 55 each. Then nothing is left to explain, and the discount is written down.
  await split.getByRole("button", { name: "Editar Refresco 2X$90" }).click();
  const item = sheet(page, "Editar artículo");
  await item.getByLabel("¿Cuánto costó?").fill("110");
  await item.getByRole("button", { name: "Guardar artículo" }).click();
  await expect(billLine(split, "Total")).toBeHidden();
  await button(page, "Agregar descuento o propina").click();
  const bill = sheet(page, "Además de los artículos");
  await expect(billLine(bill, "Total del gasto")).toHaveText("$110.50");
  await bill.getByLabel("Descuento").fill("20");
  await expect(billLine(bill, "Total del gasto")).toHaveText("$90.50");
  await bill.getByRole("button", { name: "Guardar" }).click();
  await expect(bill).toBeHidden();
  await expect(billLine(split, "Descuento")).toHaveText("-$20.00");
  await expect(billLine(split, "Total")).toHaveText("$90.50");

  await split.getByRole("checkbox", { name: /Refresco/ }).check();
  await choosePerson(split, "Luis");
  await split.getByRole("checkbox", { name: /Refresco/ }).check();
  await split.getByRole("checkbox", { name: /Agua mineral/ }).check();
  await split.getByRole("button", { name: "Listo" }).click();
  await expect(form.getByLabel("Monto del gasto")).toHaveValue("90.50");
  await expect(form.getByText(/Lo que leímos suma/)).toBeHidden();
  await form.getByRole("button", { name: "Guardar gasto" }).click();
  await expect(form).toBeHidden();
  expect(await readExpenses(ana, id)).toMatchObject([
    { amount_minor: 9_050, split_method: "items", parts: [4_505, 4_545] },
  ]);

  // It is still there later, to read and to change.
  await page.getByRole("button", { name: /Súper La Esquina/ }).click();
  const details = sheet(page, "Súper La Esquina");
  const extras = details.locator("section", { hasText: "Además de los artículos" });
  await expect(extras.getByRole("listitem")).toHaveText(/Descuento.*-\$20\.00/);
  await button(page, "Editar").click();
  const edit = sheet(page, "Editar gasto");
  await edit.getByRole("button", { name: /por artículo/ }).click();
  await button(page, "Editar descuento o propina").click();
  await expect(bill.getByLabel("Descuento")).toHaveValue("20");
  await bill.getByLabel("Descuento").fill("");
  await bill.getByLabel("Propina").fill("45");
  await bill.getByLabel("Propina").press("Enter");
  await expect(billLine(split, "Propina")).toHaveText("$45.00");
  await expect(billLine(split, "Total")).toHaveText("$155.50");
  await split.getByRole("button", { name: "Listo" }).click();
  await button(page, "Guardar cambios").click();
  await expect(edit).toBeHidden();
  await expect(extras.getByRole("listitem")).toHaveText(/Propina.*\$45\.00/);
  await page.goto(`/planes/${id}/actividad`);
  await expect(page.getByText("Descuento: $20.00 → $0.00")).toBeVisible();
  await expect(page.getByText("Propina: $0.00 → $45.00")).toBeVisible();
});

test("the tip and the discount of a bill are also written by hand", async ({ page }) => {
  await openPlan(page, await createPerson("Ana"), "Luis");
  await button(page, "Agregar gasto").click();
  const form = sheet(page, "Nuevo gasto");
  await form.getByRole("button", { name: /Cambiar cómo se divide/ }).click();
  const split = sheet(page, "¿Cómo se divide?");
  await split.getByText("Artículos", { exact: true }).first().click();
  // There is nothing to add a tip to yet.
  await expect(split.getByRole("button", { name: /descuento o propina/ })).toHaveCount(0);
  await split.getByRole("button", { name: "Agregar artículo" }).click();
  const item = sheet(page, "Agregar artículo");
  await item.getByLabel("¿Qué fue?").fill("Cena");
  await item.getByLabel("¿Cuánto costó?").fill("400");
  await item.getByLabel("¿Cuánto costó?").press("Enter");

  await button(page, "Agregar descuento o propina").click();
  const bill = sheet(page, "Además de los artículos");
  await expect(bill.getByLabel("Descuento")).toBeFocused();
  await bill.getByLabel("Propina").fill("diez");
  await bill.getByRole("button", { name: "Guardar" }).click();
  await expect(bill.getByText(/Ese monto no se entiende/)).toBeVisible();
  await expect(bill.getByLabel("Propina")).toBeFocused();
  await bill.getByLabel("Propina").fill("40");
  await bill.getByLabel("Descuento").fill("440");
  await expect(bill.getByText("El descuento debe ser menor que la cuenta")).toBeVisible();
  await bill.getByLabel("Descuento").fill("100");
  await bill.getByLabel("Impuestos").fill("64");
  await bill.getByLabel("Otros cargos").fill("6");
  await bill.getByRole("button", { name: "Guardar" }).click();

  // The sheet of the discount lives inside this one, with a total of its own.
  await expect(split.locator("dl").first().locator("dt")).toHaveText([
    "Artículos",
    "Descuento",
    "Propina",
    "Impuestos",
    "Otros cargos",
    "Total",
  ]);
  await expect(billLine(split, "Total")).toHaveText("$410.00");

  // Another item does not change the total by itself: it says what is left, and offers the sum.
  await split.getByRole("button", { name: "Agregar artículo" }).click();
  await item.getByLabel("¿Qué fue?").fill("Postre");
  await item.getByLabel("¿Cuánto costó?").fill("90");
  await item.getByLabel("¿Cuánto costó?").press("Enter");
  await expect(billLine(split, "Diferencia con el total")).toHaveText("-$90.00");
  await split.getByRole("button", { name: "Usar $500.00 como total" }).click();
  await expect(billLine(split, "Diferencia con el total")).toBeHidden();
  await expect(billLine(split, "Total")).toHaveText("$500.00");
});

test("a ticket is scanned from the list of Plans too", async ({ page }) => {
  const ana = await createPerson("Ana");
  await newPlan(ana, { name: "Depa", emoji: "🏠" });
  await newPlan(ana, { name: "Oaxaca" });
  await ana.enter(page.context());
  await page.goto("/planes");
  await button(page, "Agregar").click();
  await button(page, "Escanear ticket").click();
  await sheet(page, "¿En qué Plan?").getByRole("button", { name: /Depa/ }).click();
  await choosePhoto(sheet(page, "Escanear ticket"), "good");
  const form = sheet(page, "Nuevo gasto");
  await expect(form.getByText(NOTICE)).toBeVisible();

  // Left halfway, it says in which Plan it is.
  await form.getByRole("button", { name: "Cerrar" }).click();
  await button(page, "Agregar").click();
  await button(page, "Escanear ticket").click();
  await sheet(page, "¿En qué Plan?")
    .getByRole("button", { name: /Depa.*Tienes un ticket sin guardar/ })
    .click();
  await button(page, "Continuar con este ticket").click();
  await expect(form.getByText(NOTICE)).toBeVisible();
  await form.getByRole("button", { name: "Guardar gasto" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Depa" })).toBeVisible();
  await expect(page.getByRole("button", { name: /Tacos Don Beto/ })).toBeVisible();
});

test("the route does not work for strangers nor for other files", async ({ request, page }) => {
  const ana = await createPerson("Ana");
  const plan = await newPlan(ana);
  const url = `/api/receipts/scan?plan=${plan}&currency=MXN`;
  const jpeg = (await ticketPhoto(page, "good")).buffer;
  const scan = async (session: string | undefined, data: Buffer) => {
    const headers = session ? { Authorization: `Bearer ${session}` } : undefined;
    const response = await request.post(url, { data, headers });
    return [response.status(), await response.json()];
  };
  const tokenOf = async ({ client }: Device) =>
    (await client.auth.getSession()).data.session?.access_token;

  expect(await scan(undefined, jpeg)).toEqual([401, { error: "session_expired" }]);
  expect(await scan("made.up.token", jpeg)).toEqual([401, { error: "session_expired" }]);
  expect(await scan(await tokenOf(await createPerson("Eva")), jpeg)).toEqual([
    409,
    { error: "plan_not_found" },
  ]);
  expect(await scan(await tokenOf(ana), Buffer.from("<svg/>"))).toEqual([
    400,
    { error: "scan_failed" },
  ]);
  expect(await callDatabase(ana.client.rpc("my_scans"))).toMatchObject([{ remaining: 30 }]);
});
