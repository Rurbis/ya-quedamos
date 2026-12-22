import type { Page } from "@playwright/test";
import { createPerson, type Device } from "./accounts";
import { asOwner, makeAuthor } from "./database";
import { expect, skipEntrance, test } from "./helpers";
import { callDatabase, newPlan } from "./plans";

// SPEC-platform-admin.md §8. The switch and the limits are the same for everybody: these tests run in
// the project "platform" of playwright.config.ts, once all the others are over, one after the other.
test.describe.configure({ mode: "serial" });

const BACK_TO_NORMAL = `
  update private.scan_settings
    set is_on = true, monthly_per_person = 30, daily_total = 100, paused_until = null;
  update private.platform_alerts set resolved_at = now() where resolved_at is null;
  delete from private.daily_runs where ran_at > now() - interval '1 minute' and created = 7;
  delete from private.daily_runs where ran_at < now() - interval '26 hours';
`;

let ana: Device;

test.beforeAll(async () => {
  asOwner(BACK_TO_NORMAL);
  ana = await createPerson("Ana");
  makeAuthor(ana);
});

test.afterAll(() => {
  asOwner(BACK_TO_NORMAL);
});

test.beforeEach(async ({ page }) => {
  await skipEntrance(page);
});

async function openPanel(page: Page) {
  await ana.enter(page.context());
  await page.goto("/admin");
  await expect(page.getByRole("heading", { name: "Panel de la plataforma" })).toBeVisible();
}

const myScans = async (person: Device) => (await callDatabase(person.client.rpc("my_scans")))[0];

test("turning the reading off stops everybody at once, and turning it on brings it back", async ({
  page,
  browser,
}) => {
  const luis = await createPerson("Luis");
  const plan = await newPlan(luis);
  await openPanel(page);

  const reading = page.getByRole("switch", { name: "Lectura de tickets con IA" });
  await expect(reading).toBeChecked();
  await reading.click();
  await expect(page.getByText("Lectura de tickets apagada")).toBeVisible();
  await expect(reading).not.toBeChecked();
  await expect(page.getByText(/Apagada: nadie puede escanear/)).toBeVisible();
  expect((await myScans(luis))?.refusal).toBe("scan_off");

  // Luis, on his phone, is told to write it by hand.
  const his = await browser.newContext();
  const phone = await his.newPage();
  await skipEntrance(phone);
  await luis.enter(his);
  await phone.goto(`/planes/${plan}`);
  await phone.getByRole("button", { name: "Escanear", exact: true }).click();
  await expect(
    phone.getByText("Por ahora no podemos leer tickets. Anota el gasto a mano"),
  ).toBeVisible();
  await his.close();

  await reading.click();
  await expect(page.getByText("Lectura de tickets encendida")).toBeVisible();
  await expect(reading).toBeChecked();
  expect((await myScans(luis))?.refusal).toBeNull();
});

test("the limits change what everybody has left", async ({ page }) => {
  const luis = await createPerson("Luis");
  await openPanel(page);
  await page.getByRole("button", { name: /^Límites/ }).click();
  const sheet = page.getByRole("dialog", { name: "Límites de la lectura" });
  const monthly = sheet.getByLabel("Tickets por persona al mes");
  const daily = sheet.getByLabel("Lecturas de todos al día");
  await expect(monthly).toHaveValue("30");
  await expect(daily).toHaveValue("100");

  await monthly.fill("101");
  await daily.fill("dos");
  await sheet.getByRole("button", { name: "Guardar" }).click();
  await expect(sheet.getByText("Escribe un número entero de 0 a 100.")).toBeVisible();
  await expect(sheet.getByText("Escribe un número entero de 0 a 500.")).toBeVisible();

  await monthly.fill("12");
  await daily.fill("80");
  await sheet.getByRole("button", { name: "Guardar" }).click();
  await expect(page.getByText("Límites guardados")).toBeVisible();
  await expect(sheet).toBeHidden();
  await expect(
    page.getByRole("button", { name: /12 por persona al mes · 80 al día/ }),
  ).toBeVisible();
  expect(await myScans(luis)).toMatchObject({ monthly: 12, remaining: 12 });
});

test("a pause for the credit ends with a tap, and an alert is closed by hand", async ({ page }) => {
  asOwner(`
    update private.scan_settings set paused_until = now() + interval '1 hour';
    insert into private.platform_alerts (kind, times) values ('scan_out_of_credit', 3);
  `);
  await openPanel(page);

  const alerts = page.getByRole("region", { name: "Alertas" });
  await expect(alerts.getByText("Se acabó el crédito de la IA")).toBeVisible();
  await expect(alerts.getByText(/Pasó 3 veces/)).toBeVisible();
  await expect(page.getByText(/En pausa hasta (hoy|mañana) a las/)).toBeVisible();

  await page.getByRole("button", { name: "Reanudar ahora" }).click();
  await expect(page.getByText("Listo. El siguiente ticket vuelve a probar.")).toBeVisible();
  await expect(page.getByText(/Encendida: cualquiera con cuenta/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Reanudar ahora" })).toHaveCount(0);

  await alerts.getByRole("button", { name: "Ya lo resolví" }).click();
  await expect(page.getByText("Alerta cerrada")).toBeVisible();
  await expect(alerts.getByText("Todo en orden")).toBeVisible();
});

test("the panel says when the photos are about to fill their space", async ({ page }) => {
  asOwner("insert into private.platform_alerts (kind) values ('photos_almost_full');");
  await openPanel(page);
  const alerts = page.getByRole("region", { name: "Alertas" });
  await expect(alerts.getByText("Las fotos están por llenar su espacio")).toBeVisible();
  await expect(alerts.getByText(/80 % del GB/)).toBeVisible();

  // The daily task measures again, and there is room.
  asOwner("select private.watch_free_space();");
  await page.getByRole("button", { name: "Actualizar" }).click();
  await expect(alerts.getByText("Todo en orden")).toBeVisible();
});

test("the panel says when the daily task stopped running, and what failed the last time", async ({
  page,
}) => {
  // Its last run, 30 hours ago, could not send the pushes.
  asOwner(`
    delete from private.daily_runs;
    insert into private.daily_runs (ran_at, created, paused, photos, forgotten, pushed, failed)
      values (now() - interval '30 hours', 2, 1, 0, 3, 0, '{push}');
  `);
  await openPanel(page);
  const alerts = page.getByRole("region", { name: "Alertas" });
  await expect(alerts.getByText("La tarea diaria no ha corrido")).toBeVisible();
  const daily = page.getByRole("region", { name: "Tarea diaria" });
  await expect(
    daily.getByText(
      /Anotó 2 gastos recurrentes y pausó 1 recurrente\. Borró 0 fotos sueltas y 3 avisos viejos\./,
    ),
  ).toBeVisible();
  await expect(daily.getByText("No pudo mandar push. Lo vuelve a intentar mañana.")).toBeVisible();

  // It runs again.
  asOwner(`
    insert into private.daily_runs (created, paused, photos, forgotten, pushed, failed)
      values (7, 0, 0, 0, 0, '{}');
  `);
  await page.getByRole("button", { name: "Actualizar" }).click();
  await expect(alerts.getByText("Todo en orden")).toBeVisible();
  await expect(
    daily.getByText(/La última vez fue hoy a las .*\. Anotó 7 gastos recurrentes\./),
  ).toBeVisible();
  await expect(daily.getByText(/No pudo/)).toHaveCount(0);
});
