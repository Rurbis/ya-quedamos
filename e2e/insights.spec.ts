import { readFileSync } from "node:fs";
import type { Download, Page } from "@playwright/test";
import { strFromU8, unzipSync } from "fflate";
import { exactDecimal } from "../src/lib/money/format-money";
import { createPerson, type Device } from "./accounts";
import { expect, skipEntrance, test } from "./helpers";
import { callDatabase, daysAgo, newExpense, newPlan, newSettlement, readBalances } from "./plans";

// SPEC-insights.md §7. The sums themselves are tested in src/lib/insights/insights.test.ts.

test.beforeEach(async ({ page }) => {
  await skipEntrance(page);
});

/** A Plan of Ana with Luis and Sofía, who have no account. */
async function newTrip(ana: Device) {
  const id = await newPlan(ana, { name: "Viaje a Oaxaca" });
  for (const name of ["Luis", "Sofía"]) {
    await callDatabase(ana.client.rpc("add_pending_member", { plan_id: id, name }));
  }
  return id;
}

async function openCharts(page: Page, person: Device, planId: string) {
  await person.enter(page.context());
  await page.goto(`/planes/${planId}/graficas`);
  await expect(page.getByRole("heading", { level: 1, name: "Gráficas" })).toBeVisible();
}

const rowOf = (page: Page, section: string, name: string) =>
  page
    .getByRole("region", { name: section })
    .getByRole("listitem")
    .filter({ has: page.getByText(name, { exact: true }) });

test("the charts say where the money went, and every one adds up", async ({ page }) => {
  const ana = await createPerson("Ana");
  const id = await newTrip(ana);
  await newExpense(ana, id, {
    description: "Hotel",
    amountMinor: 300_000,
    category: "lodging",
    spentOn: daysAgo(2),
  });
  await newExpense(ana, id, {
    description: "Mole",
    amountMinor: 120_000,
    category: "food",
    spentOn: daysAgo(1),
    paidBy: { 1: 120_000 },
  });
  await newExpense(ana, id, {
    description: "Taxi",
    amountMinor: 30_000,
    category: "transport",
    spentOn: daysAgo(1),
    paidBy: { 2: 30_000 },
    split: [1, 1, 0],
  });
  await openCharts(page, ana, id);

  const total = page.getByRole("region", { name: "Total" });
  await expect(total).toContainText("En todo el Plan gastaron");
  await expect(total).toContainText("$4,500.00");
  await expect(total).toContainText("En 3 gastos · a ti te tocan $1,550.00");

  // The largest first, with whole percentages that add up to 100.
  const categories = page.getByRole("region", { name: "Por categoría" }).getByRole("listitem");
  await expect(categories).toHaveText([
    /Hospedaje · 67\s%\s*\$3,000\.00/,
    /Comida · 27\s%\s*\$1,200\.00/,
    /Transporte · 6\s%\s*\$300\.00/,
  ]);

  await expect(rowOf(page, "Por persona", "Tú")).toContainText("Pagaste $3,000.00");
  await expect(rowOf(page, "Por persona", "Tú")).toContainText("te toca$1,550.00");
  await expect(rowOf(page, "Por persona", "Luis")).toContainText("Pagó $1,200.00");
  await expect(rowOf(page, "Por persona", "Luis")).toContainText("le toca$1,550.00");
  await expect(rowOf(page, "Por persona", "Sofía")).toContainText("Pagó $300.00");
  await expect(rowOf(page, "Por persona", "Sofía")).toContainText("le toca$1,400.00");

  // Over time, the largest day shows until somebody chooses another one.
  const time = page.getByRole("region", { name: "En el tiempo" });
  await expect(time).toContainText("Por día");
  await expect(time).toContainText("El día que más gastaron$3,000.00");

  await time.getByText("Ver como tabla").click();
  const table = time.getByRole("table");
  await expect(table.getByRole("row")).toHaveCount(3);
  await expect(table.getByRole("row").nth(1)).toContainText("$3,000.00");
  await expect(table.getByRole("row").nth(2)).toContainText("$1,500.00");
});

test("the keyboard and the finger show the amount of each column", async ({ page, hasTouch }) => {
  const ana = await createPerson("Ana");
  const id = await newTrip(ana);
  await newExpense(ana, id, { amountMinor: 10_000, spentOn: daysAgo(3) });
  await newExpense(ana, id, { amountMinor: 70_000, spentOn: daysAgo(1) });
  await openCharts(page, ana, id);

  const time = page.getByRole("region", { name: "En el tiempo" });
  const chart = time.getByRole("group", { name: "Gastos por día" });
  if (hasTouch) {
    await chart.scrollIntoViewIfNeeded();
    const box = await chart.boundingBox();
    if (!box) throw new Error("The chart is not on the screen");
    // Three days, three columns: the first one is on the left.
    await page.touchscreen.tap(box.x + box.width / 6, box.y + box.height - 4);
  } else {
    await chart.focus();
    await chart.press("Home");
  }
  await expect(time).toContainText(/Día\$100\.00/);
  if (!hasTouch) {
    await chart.press("ArrowRight");
    await expect(time).toContainText(/Día\$0\.00/);
    await chart.press("End");
    await expect(time).toContainText(/Día\$700\.00/);
  }
});

test("a period changes every chart at once", async ({ page }) => {
  const ana = await createPerson("Ana");
  const id = await newTrip(ana);
  await newExpense(ana, id, { amountMinor: 20_000, spentOn: daysAgo(30), category: "rent" });
  await newExpense(ana, id, { amountMinor: 6_000, spentOn: daysAgo(0), category: "food" });
  await openCharts(page, ana, id);

  const total = page.getByRole("region", { name: "Total" });
  await expect(total).toContainText("$260.00");
  await page.getByText("Últimos 7 días", { exact: true }).click();
  await expect(total).toContainText("En los últimos 7 días gastaron");
  await expect(total).toContainText("$60.00");
  await expect(
    page.getByRole("region", { name: "Por categoría" }).getByRole("listitem"),
  ).toHaveText([/Comida · 100\s%/]);
});

test("a period without expenses says so and offers the whole Plan", async ({ page }) => {
  const ana = await createPerson("Ana");
  const id = await newTrip(ana);
  await newExpense(ana, id, { amountMinor: 20_000, spentOn: daysAgo(10) });
  await openCharts(page, ana, id);

  await page.getByText("Últimos 7 días", { exact: true }).click();
  await expect(page.getByText("Sin gastos en este periodo")).toBeVisible();
  await page.getByRole("button", { name: "Ver todo el Plan" }).click();
  await expect(page.getByRole("region", { name: "Total" })).toContainText("$200.00");
});

test("a Plan without expenses has nothing to draw yet", async ({ page }) => {
  const ana = await createPerson("Ana");
  const id = await newTrip(ana);
  await openCharts(page, ana, id);
  await expect(page.getByText("Todavía no hay gastos")).toBeVisible();
  await page.getByRole("link", { name: "Ir al Plan" }).click();
  await expect(page).toHaveURL(new RegExp(`/planes/${id}$`));
});

test("the Plan opens its charts", async ({ page }) => {
  const ana = await createPerson("Ana");
  const id = await newTrip(ana);
  await newExpense(ana, id, { amountMinor: 45_600 });
  await ana.enter(page.context());
  await page.goto(`/planes/${id}`);
  await page.getByRole("link", { name: "Gráficas" }).click();
  await expect(page).toHaveURL(new RegExp(`/planes/${id}/graficas$`));
  await expect(page.getByRole("region", { name: "Total" })).toContainText("$456.00");
});

test("nobody sees the charts of a Plan that is not theirs", async ({ page }) => {
  const ana = await createPerson("Ana");
  const id = await newTrip(ana);
  await newExpense(ana, id, { amountMinor: 45_600 });
  const stranger = await createPerson("Desconocido");
  await stranger.enter(page.context());
  await page.goto(`/planes/${id}/graficas`);
  await expect(page.getByText("No encontramos este Plan")).toBeVisible();
  await expect(page.getByText("$456.00")).toHaveCount(0);
});

/**
 * Taps a button of "Descargar las cuentas" and waits for the file. Gives the name the app wrote too:
 * WebKit on Linux saves "Ya Quedamos - Viaje.pdf" as "Ya_Quedamos_-_Viaje.pdf".
 */
async function downloadFile(
  page: Page,
  button: "Excel" | "PDF",
): Promise<{ file: Download; name: string }> {
  const card = page.getByRole("region", { name: "Descargar las cuentas" });
  const [file] = await Promise.all([
    page.waitForEvent("download"),
    card.getByRole("button", { name: button, exact: true }).click(),
  ]);
  const ready = card.getByText(/^Listo: /);
  await expect(ready).toBeVisible();
  const name = (await ready.innerText()).replace(/^Listo: /, "");
  expect([name, name.replaceAll(" ", "_")]).toContain(file.suggestedFilename());
  return { file, name };
}

/** The text of every cell of a sheet of the workbook. */
function sheetTexts(parts: Record<string, Uint8Array>, sheet: number): string[] {
  const xml = strFromU8(parts[`xl/worksheets/sheet${sheet}.xml`] ?? new Uint8Array());
  return [...xml.matchAll(/<t xml:space="preserve">(.*?)<\/t>|<v>(.*?)<\/v>/g)].map(
    ([, text, value]) => text ?? value ?? "",
  );
}

test("the files carry the whole Plan with the balances of Saldos", async ({ page }) => {
  const ana = await createPerson("Ana");
  const id = await newTrip(ana);
  await newExpense(ana, id, {
    description: "Hotel",
    amountMinor: 300_000,
    category: "lodging",
    spentOn: daysAgo(40),
  });
  await newExpense(ana, id, {
    description: "=Mole & más",
    amountMinor: 120_000,
    spentOn: daysAgo(1),
    paidBy: { 1: 120_000 },
  });
  await newSettlement(ana, id, { from: 2, to: 0, amountMinor: 50_000 });
  await openCharts(page, ana, id);
  // The file is always the whole Plan, whatever period the charts show.
  await page.getByText("Últimos 7 días", { exact: true }).click();

  const excel = await downloadFile(page, "Excel");
  expect(excel.name).toMatch(/^Ya Quedamos - Viaje a Oaxaca - \d{4}-\d{2}-\d{2}\.xlsx$/);
  const parts = unzipSync(readFileSync(await excel.file.path()));
  const summary = sheetTexts(parts, 1);
  // The real names, also the one of whoever downloads it.
  expect(summary).toEqual(expect.arrayContaining(["Ana", "Luis", "Sofía", "Sin cuenta"]));
  expect(summary).not.toContain("Tú");
  for (const balance of await readBalances(ana, id)) {
    expect(summary).toContain(exactDecimal(balance, "MXN"));
  }
  expect(sheetTexts(parts, 2)).toEqual(
    expect.arrayContaining(["Hotel", "3000.00", "=Mole &amp; más", "1200.00"]),
  );
  expect(sheetTexts(parts, 4)).toEqual(expect.arrayContaining(["Sofía", "Ana", "500.00"]));

  const pdf = await downloadFile(page, "PDF");
  expect(pdf.name).toMatch(/^Ya Quedamos - Viaje a Oaxaca - \d{4}-\d{2}-\d{2}\.pdf$/);
  const bytes = readFileSync(await pdf.file.path()).toString("latin1");
  expect(bytes.startsWith("%PDF-")).toBe(true);
  expect(bytes).toContain("/Title (Ya Quedamos - Viaje a Oaxaca)");
});

test("the code that writes the files arrives only when somebody asks for one", async ({ page }) => {
  const ana = await createPerson("Ana");
  const id = await newTrip(ana);
  await newExpense(ana, id, { amountMinor: 45_600 });
  await openCharts(page, ana, id);

  /** Which of the loaded scripts carry the writer of each file. */
  const writers = () =>
    page.evaluate(async () => {
      const scripts = performance
        .getEntriesByType("resource")
        .map(({ name }) => name)
        .filter((name) => name.endsWith(".js"));
      const sources = await Promise.all(
        scripts.map((url) => fetch(url).then((response) => response.text())),
      );
      return {
        excel: sources.some((source) => source.includes("_xlnm._FilterDatabase")),
        pdf: sources.some((source) => source.includes("FlateDecode")),
      };
    });

  expect(await writers()).toEqual({ excel: false, pdf: false });
  await downloadFile(page, "Excel");
  expect(await writers()).toEqual({ excel: true, pdf: false });
  await downloadFile(page, "PDF");
  expect(await writers()).toEqual({ excel: true, pdf: true });
});

test("a phone that shares files offers to send the file", async ({ page }) => {
  await page.addInitScript(() => {
    const shared: string[] = [];
    Object.assign(window, { shared });
    Object.defineProperty(navigator, "canShare", {
      value: (data: ShareData) => (data.files?.length ?? 0) > 0,
    });
    Object.defineProperty(navigator, "share", {
      value: async (data: ShareData) => {
        shared.push(...(data.files ?? []).map(({ name, type }) => `${name} (${type})`));
      },
    });
  });
  const ana = await createPerson("Ana");
  const id = await newTrip(ana);
  await newExpense(ana, id, { amountMinor: 45_600 });
  await openCharts(page, ana, id);

  const { name } = await downloadFile(page, "PDF");
  await page.getByRole("button", { name: "Compartir" }).click();
  await expect
    .poll(() => page.evaluate(() => (window as unknown as { shared: string[] }).shared))
    .toEqual([`${name} (application/pdf)`]);
});

test("a browser that cannot share files only downloads them", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "canShare", { value: () => false });
  });
  const ana = await createPerson("Ana");
  const id = await newTrip(ana);
  await newExpense(ana, id, { amountMinor: 45_600 });
  await openCharts(page, ana, id);
  await downloadFile(page, "Excel");
  await expect(page.getByRole("button", { name: "Compartir" })).toHaveCount(0);
});

test("Ajustes del Plan leads to the files", async ({ page }) => {
  const ana = await createPerson("Ana");
  const id = await newTrip(ana);
  await newExpense(ana, id, { amountMinor: 45_600 });
  await ana.enter(page.context());
  await page.goto(`/planes/${id}/ajustes`);
  await page.getByRole("link", { name: /Descargar las cuentas/ }).click();
  await expect(page).toHaveURL(new RegExp(`/planes/${id}/graficas#descargar$`));
  await expect(
    page
      .getByRole("region", { name: "Descargar las cuentas" })
      .getByRole("button", { name: "Excel" }),
  ).toBeInViewport();
});

test("an archived Plan still shows its charts and gives its files", async ({ page }) => {
  const ana = await createPerson("Ana");
  const id = await newTrip(ana);
  await newExpense(ana, id, { amountMinor: 45_600 });
  await callDatabase(ana.client.rpc("archive_plan", { plan_id: id }));
  await openCharts(page, ana, id);
  await expect(page.getByRole("region", { name: "Total" })).toContainText("$456.00");
  const { name } = await downloadFile(page, "PDF");
  expect(name).toMatch(/\.pdf$/);
});
