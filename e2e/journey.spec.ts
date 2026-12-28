import type { Page } from "@playwright/test";
import { newEmail, readCode } from "./accounts";
import { expect, skipEntrance, test, watchPolicy } from "./helpers";
import { ticketPhoto } from "./tickets";

// SPEC.md §18: the whole way, from the public page to nobody owing anything, only by touching the
// screens. The other files start halfway, with the data already there.

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const heading = (page: Page, name: string) => page.getByRole("heading", { name, exact: true });
const sheet = (page: Page, name: string) => page.getByRole("dialog", { name, exact: true });

async function signUp(page: Page, name: string) {
  const email = newEmail();
  await page.getByLabel("Correo").fill(email);
  await button(page, "Crear mi cuenta").click();
  await page.getByLabel("Código").fill(await readCode(email));
  await page.getByLabel("Tu nombre o apodo").fill(name);
  await button(page, "Listo").click();
}

test("two people who had never been here split a trip and end up even", async ({
  page,
  browser,
}) => {
  test.setTimeout(120_000);
  const errors: string[] = [];
  page.on("pageerror", ({ message }) => errors.push(message));

  // Ana names the Plan on the public page, makes her account and finds the name waiting.
  await skipEntrance(page);
  await page.goto("/");
  await page.getByLabel("Nombre del Plan").fill("Viaje a la playa");
  await button(page, "Crear mi primer Plan").click();
  await signUp(page, "Ana");
  await expect(page.getByLabel("Nombre del Plan")).toHaveValue("Viaje a la playa");
  await button(page, "Crear Plan").click();
  await expect(page.getByText("Sin gastos todavía")).toBeVisible();

  await button(page, "Invitar").click();
  const invite = page.locator("dialog[open]");
  await invite.getByRole("button", { name: /Crear un link/ }).click();
  await invite.getByRole("button", { name: "Crear link" }).click();
  const link = await invite.getByLabel("Tu link está listo").inputValue();
  await page.keyboard.press("Escape");
  await expect(invite).toBeHidden();

  // Luis opens the link on his phone, makes his account and asks to join.
  const luisPhone = await browser.newContext();
  const blocked = await watchPolicy(luisPhone);
  const luis = await luisPhone.newPage();
  luis.on("pageerror", ({ message }) => errors.push(message));
  await skipEntrance(luis);
  await luis.goto(link);
  await signUp(luis, "Luis");
  await expect(heading(luis, "Viaje a la playa")).toBeVisible();
  await button(luis, "Solicitar unirme").click();
  await expect(heading(luis, "Listo, ya pediste unirte")).toBeVisible();

  // Nobody reloads from here on: each phone hears what the other one does.
  await page.getByRole("button", { name: /Luis/ }).click();
  await sheet(page, "Luis quiere unirse").getByRole("button", { name: "Aceptar" }).click();
  await expect(page.getByText("Luis ya está en el Plan")).toBeVisible();
  await luis.getByRole("link", { name: "Abrir el Plan" }).click();
  await expect(luis.getByText("Sin gastos todavía")).toBeVisible();

  // One expense by hand and another one from its ticket.
  const form = sheet(page, "Nuevo gasto");
  await button(page, "Agregar gasto").click();
  await form.getByLabel("Monto del gasto").fill("100");
  await form.getByLabel("¿En qué se fue?").fill("Gasolina");
  await form.getByRole("button", { name: "Guardar gasto" }).click();
  await expect(luis.getByRole("button", { name: /Gasolina/ })).toContainText("$50.00");

  await button(page, "Escanear").click();
  await sheet(page, "Escanear ticket")
    .locator('input[type="file"]')
    .setInputFiles(await ticketPhoto(page, "good"));
  await expect(form.getByLabel("Monto del gasto")).toHaveValue("220");
  await form.getByRole("button", { name: "Guardar gasto" }).click();
  await expect(luis.getByRole("button", { name: /Tacos Don Beto/ })).toContainText("$110.00");

  // Luis pays all he owes; it counts when Ana says that it arrived.
  await button(luis, "Registrar pago").click();
  const payment = sheet(luis, "Registrar pago");
  await expect(payment.getByLabel("Monto del pago")).toHaveValue("160");
  await payment.getByRole("button", { name: "Guardar pago" }).click();
  await expect(luis.getByText("Falta que Ana lo confirme")).toBeVisible();
  await expect(page.getByText("Luis dice que te pagó $160.00")).toBeVisible();
  await button(page, "Confirmar").click();
  await expect(sheet(page, "¡Ya quedaron!")).toContainText("Viaje a la playa quedó en ceros");
  await expect(luis.getByText("Nadie le debe nada a nadie.").first()).toBeVisible();

  expect(blocked).toEqual([]);
  expect(errors).toEqual([]);
  await luisPhone.close();
});
