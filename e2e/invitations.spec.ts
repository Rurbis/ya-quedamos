import type { Page } from "@playwright/test";
import { createPerson, newEmail, readCode } from "./accounts";
import { expect, skipEntrance, test } from "./helpers";
import { callDatabase, newInvite, newPlan } from "./plans";

// SPEC-invitations.md §7. Who may do what is tested in supabase/tests/invitations.test.sql.

test.beforeEach(async ({ page }) => {
  await skipEntrance(page);
});

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const heading = (page: Page, name: string) => page.getByRole("heading", { name, exact: true });

test("an invited friend gets in, in the place that was waiting for them", async ({
  page,
  context,
  browser,
}) => {
  const ana = await createPerson("Ana");
  const id = await newPlan(ana);
  await callDatabase(ana.client.rpc("add_pending_member", { plan_id: id, name: "Tío Juan" }));
  await ana.enter(context);
  await page.goto(`/planes/${id}`);

  // Ana makes the link.
  await button(page, "Invitar").click();
  const sheet = page.locator("dialog[open]");
  await expect(sheet.getByRole("radio", { name: "7 días" })).toBeChecked();
  await sheet.getByText("30 días").click();
  await sheet.getByRole("button", { name: "Crear link" }).click();
  const link = await sheet.getByLabel("Tu link está listo").inputValue();
  expect(link).toMatch(/^http:\/\/localhost:3000\/unirse\/[\w-]{43}$/);
  await expect(sheet.getByRole("listitem").filter({ hasText: "Lo creó Ana" })).toHaveCount(1);
  const whatsApp = await sheet
    .getByRole("link", { name: "Mandar por WhatsApp" })
    .getAttribute("href");
  expect(new URL(whatsApp ?? "").searchParams.get("text")).toBe(
    `Únete a "Viaje a la playa" en Ya Quedamos, para dividir los gastos sin hacer cuentas: ${link}`,
  );

  // Juan opens it on his own phone.
  const juan = await createPerson("Juan Pérez");
  const juansPhone = await browser.newContext();
  await juan.enter(juansPhone);
  const juansPage = await juansPhone.newPage();
  await skipEntrance(juansPage);
  await juansPage.goto(link);
  await expect(juansPage.getByText("Ana te invita a")).toBeVisible();
  await expect(heading(juansPage, "Viaje a la playa")).toBeVisible();
  await expect(juansPage.getByText("Tío Juan")).toBeHidden();
  await button(juansPage, "Solicitar unirme").click();
  await expect(heading(juansPage, "Listo, ya pediste unirte")).toBeVisible();
  await juansPage.getByRole("link", { name: "Ir a tus Planes" }).click();
  const waiting = juansPage.getByRole("region", { name: "En espera" });
  await expect(waiting).toContainText("Falta que te acepten");
  await expect(juansPage.getByText("Crea tu primer Plan")).toBeVisible();

  // Ana finds out and says who he is.
  await page.goto("/planes");
  await page.getByRole("link", { name: /Juan Pérez Quiere unirse a Viaje a la playa/ }).click();
  await page.getByRole("button", { name: /Juan Pérez/ }).click();
  await expect(sheet.getByRole("heading", { name: "Juan Pérez quiere unirse" })).toBeVisible();
  await sheet.getByText("Sí, es Tío Juan").click();
  await sheet.getByRole("button", { name: "Aceptar" }).click();
  await expect(page.getByText("Juan Pérez ya está en el Plan")).toBeVisible();
  await expect(page.getByRole("region", { name: "Quieren unirse" })).toBeHidden();
  await page.getByRole("link", { name: "Ajustes del Plan" }).click();
  const members = page.getByRole("region", { name: "Miembros" });
  await expect(members).toContainText("2 de 50");
  await expect(members).toContainText("Juan Pérez");
  await expect(members).not.toContainText("Tío Juan");

  // And the Plan shows up for him.
  await juansPage.goto(link);
  await expect(heading(juansPage, "Ya estás en el Plan")).toBeVisible();
  await juansPage.getByRole("link", { name: "Abrir el Plan" }).click();
  await expect(juansPage).toHaveURL(new RegExp(`/planes/${id}$`));
  // He is not an admin, so inviting is not up to him.
  await expect(juansPage.getByRole("link", { name: "Actividad" })).toBeVisible();
  await expect(button(juansPage, "Invitar")).toBeHidden();
  await juansPage.getByRole("link", { name: "Ajustes del Plan" }).click();
  await expect(juansPage.getByRole("region", { name: "Miembros" })).toContainText("Ana");
  await expect(button(juansPage, "Invitar")).toBeHidden();
  await juansPhone.close();
});

test("somebody without an account comes back to the invitation", async ({ page }) => {
  const ana = await createPerson("Ana");
  const token = await newInvite(ana, await newPlan(ana, { name: "Depa", emoji: "🏠" }));
  const email = newEmail();

  await page.goto(`/unirse/${token}`);
  await expect(heading(page, "Te invitaron a un Plan")).toBeVisible();
  await page.getByLabel("Correo").fill(email);
  await button(page, "Mandarme un código").click();
  await page.getByLabel("Código").fill(await readCode(email));
  await page.getByLabel("Tu nombre o apodo").fill("Beto");
  await button(page, "Listo").click();

  await expect(page).toHaveURL(new RegExp(`/unirse/${token}$`));
  await expect(heading(page, "Depa")).toBeVisible();
  await button(page, "Solicitar unirme").click();
  await expect(heading(page, "Listo, ya pediste unirte")).toBeVisible();
});

test("a link that does not work says the same whatever the reason", async ({ page, context }) => {
  const ana = await createPerson("Ana");
  const planId = await newPlan(ana, { name: "Secreto" });
  const token = await newInvite(ana, planId);
  await ana.enter(context);
  await page.goto(`/planes/${planId}/ajustes`);
  await button(page, "Invitar").click();
  await page.getByRole("button", { name: /^Cancelar el link/ }).click();
  await expect(page.getByText("Ese link ya no sirve")).toBeVisible();
  await expect(page.getByRole("region", { name: "Links activos" })).toBeHidden();

  await context.clearCookies();
  await (await createPerson("Beto")).enter(context);
  const texts = new Set<string>();
  for (const dead of [token, "x".repeat(43), token.slice(0, 20), ""]) {
    await page.goto(`/unirse/${dead}`);
    await expect(heading(page, "Este link ya no sirve")).toBeVisible();
    texts.add(await page.getByRole("main").innerText());
  }
  expect(texts.size).toBe(1);
});

test("an admin can say no, and each person can change their mind", async ({ page, context }) => {
  const ana = await createPerson("Ana");
  const planId = await newPlan(ana, { name: "Cena" });
  const first = await newInvite(ana, planId);
  const beto = await createPerson("Beto");
  await callDatabase(beto.client.rpc("request_to_join", { token: first }));

  await ana.enter(context);
  await page.goto(`/planes/${planId}/ajustes`);
  await page.getByRole("button", { name: /Beto/ }).click();
  await button(page, "Rechazar").click();
  await expect(page.getByText("Beto no entró al Plan")).toBeVisible();
  await expect(page.getByRole("region", { name: "Quieren unirse" })).toBeHidden();

  await context.clearCookies();
  await beto.enter(context);
  await page.goto(`/unirse/${first}`);
  await expect(heading(page, "No te aceptaron en el Plan")).toBeVisible();

  await page.goto(`/unirse/${await newInvite(ana, planId)}`);
  await button(page, "Solicitar unirme").click();
  await page.getByRole("link", { name: "Ir a tus Planes" }).click();
  await page.getByRole("button", { name: "Cancelar la solicitud para Cena" }).click();
  await expect(page.getByText("Cancelaste tu solicitud")).toBeVisible();
  await expect(page.getByRole("region", { name: "En espera" })).toBeHidden();
});

test("a request that was already decided is explained", async ({ page, context }) => {
  const ana = await createPerson("Ana");
  const planId = await newPlan(ana);
  const token = await newInvite(ana, planId);
  const beto = await createPerson("Beto");
  await callDatabase(beto.client.rpc("request_to_join", { token }));
  await ana.enter(context);
  await page.goto(`/planes/${planId}`);
  await page.getByRole("button", { name: /Beto/ }).click();

  // Beto cancels while Ana is looking at his request, and her screen asks again for everything, as when
  // a notice arrives. The sheet she is reading stays, to say why it no longer works.
  const [request] = await callDatabase(beto.client.rpc("my_join_requests"));
  await callDatabase(beto.client.rpc("cancel_join_request", { request_id: request?.id ?? "" }));
  await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  await expect(page.getByText("Toca para aceptar o rechazar")).toHaveCount(0);
  await button(page, "Aceptar").click();
  await expect(page.getByText("Esa solicitud ya se atendió o la cancelaron.")).toBeVisible();
});

test("the preview of a link tells nothing about the Plan", async ({ request }) => {
  const ana = await createPerson("Ana");
  const token = await newInvite(ana, await newPlan(ana, { name: "Sorpresa de Luis" }));
  const html = await (await request.get(`/unirse/${token}`)).text();
  expect(html).toContain("Te invitaron a un Plan · Ya Quedamos");
  expect(html).not.toContain("Sorpresa");
});
