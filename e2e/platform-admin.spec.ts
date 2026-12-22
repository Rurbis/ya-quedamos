import { createPerson } from "./accounts";
import { asOwner, makeAuthor } from "./database";
import { expect, skipEntrance, test } from "./helpers";
import { callDatabase } from "./plans";

// SPEC-platform-admin.md §8. These only read: the tests that change the switch shared by everybody are in
// platform-controls.spec.ts, which runs when all the others are over.

test.beforeEach(async ({ page }) => {
  await skipEntrance(page);
});

const SECTIONS = [
  "Alertas",
  "Lectura de tickets",
  "Uso de la IA",
  "Personas y Planes",
  "Avisos push",
  "Espacio",
  "Tarea diaria",
];

test("for anybody else the panel does not exist", async ({ page, context }) => {
  const luis = await createPerson("Luis");
  await luis.enter(context);
  await page.goto("/ajustes");
  await expect(page.getByRole("heading", { name: "Cuenta" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Plataforma" })).toHaveCount(0);
  await expect(page.getByRole("link", { name: /Panel de la plataforma/ })).toHaveCount(0);

  await page.goto("/admin");
  await expect(page.getByRole("heading", { name: "Esta página no existe" })).toBeVisible();
  await expect(page.getByText("Panel de la plataforma")).toHaveCount(0);
  await expect(page.getByText("Alertas")).toHaveCount(0);

  // Whatever the screen does, the database says no.
  for (const call of [
    luis.client.rpc("platform_overview"),
    luis.client.rpc("update_scan_settings", {
      is_on: false,
      monthly_per_person: 0,
      daily_total: 0,
    }),
    luis.client.rpc("resume_scans"),
  ]) {
    expect((await call).error?.message).toBe("not_allowed");
  }
  expect((await luis.client.rpc("claim_alert_email")).error?.code).toBe("42501");
  expect(await callDatabase(luis.client.rpc("am_i_platform_admin"))).toBe(false);
});

test("the author goes from Ajustes to the numbers of the whole platform", async ({
  page,
  context,
}) => {
  const ana = await createPerson("Ana Autora");
  makeAuthor(ana);
  // A ticket of yesterday, so the chart has something without taking one from today's limit.
  asOwner(
    `insert into private.receipt_scans (user_id, created_at, finished_at, outcome, model, input_tokens, output_tokens)
     values ('${ana.userId}', now() - interval '1 day', now() - interval '1 day', 'read', 'test', 1000, 100)`,
  );
  await ana.enter(context);
  await page.goto("/ajustes");
  await page.getByRole("link", { name: /Panel de la plataforma/ }).click();

  await expect(page).toHaveURL(/\/admin$/);
  await expect(
    page.getByRole("heading", { level: 1, name: "Panel de la plataforma" }),
  ).toBeVisible();
  for (const name of SECTIONS) {
    await expect(page.getByRole("heading", { level: 2, name })).toBeVisible();
  }
  await expect(page.getByRole("switch", { name: "Lectura de tickets con IA" })).toBeVisible();
  await expect(page.getByRole("group", { name: "Tickets por día, últimos 30 días" })).toBeVisible();

  const space = page.getByRole("region", { name: "Espacio" });
  await expect(space.getByText(/^\d+\s% de 500 MB$/)).toBeVisible();
  await expect(space.getByText(/^\d+\s% de 1 GB$/)).toBeVisible();

  // The same numbers the database counts, and nothing that says who anybody is.
  const overview = await callDatabase(ana.client.rpc("platform_overview"));
  expect(overview).toMatchObject({ scans: { monthly_per_person: expect.any(Number) } });
  await expect(page.getByText("Cuentas", { exact: true })).toBeVisible();
  const text = await page.locator("main").innerText();
  expect(text).not.toContain(ana.email);
  expect(text).not.toContain("Ana Autora");

  // Going back leads to Ajustes.
  await page.getByRole("link", { name: "Regresar a Ajustes" }).click();
  await expect(page).toHaveURL(/\/ajustes$/);
});

test("the chart of tickets is also a table", async ({ page, context }) => {
  const ana = await createPerson("Ana");
  makeAuthor(ana);
  asOwner(
    `insert into private.receipt_scans (user_id, created_at, finished_at, outcome)
     values ('${ana.userId}', now() - interval '2 days', now() - interval '2 days', 'busy')`,
  );
  await ana.enter(context);
  await page.goto("/admin");
  const usage = page.getByRole("region", { name: "Uso de la IA" });
  await usage.getByText("Ver como tabla").click();
  const table = usage.getByRole("table", { name: "Tickets por día, últimos 30 días" });
  await expect(table.getByRole("columnheader", { name: "Tickets" })).toBeVisible();
  await expect(table.getByRole("row")).not.toHaveCount(1);
  await expect(usage.getByText("Los días sin tickets no aparecen.")).toBeVisible();
});
