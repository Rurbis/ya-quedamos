import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.goto("/diseno");
});

test("tabs move and select with the arrow keys, Home and End", async ({ page }) => {
  const tablist = page.getByRole("tablist", { name: "Secciones del Plan" });
  const expenses = tablist.getByRole("tab", { name: "Gastos" });

  await expenses.focus();
  await page.keyboard.press("ArrowRight");
  const balances = tablist.getByRole("tab", { name: "Saldos" });
  await expect(balances).toBeFocused();
  await expect(balances).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("tabpanel", { name: "Saldos" })).toBeVisible();

  await page.keyboard.press("End");
  await expect(tablist.getByRole("tab", { name: "Estadísticas" })).toBeFocused();

  await page.keyboard.press("ArrowRight");
  await expect(expenses).toBeFocused();
  await expect(expenses).toHaveAttribute("aria-selected", "true");

  // Only the selected tab is in the Tab order.
  await expect(tablist.locator('[tabindex="0"]')).toHaveCount(1);
});

test("the sheet traps focus, closes with Escape and returns focus to its opener", async ({
  page,
}) => {
  // The empty state has its own "Agregar gasto": use the one in the layers section.
  const layers = page.getByRole("region", { name: "Capas" });
  const opener = layers.getByRole("button", { name: "Agregar gasto" });
  await opener.click();

  const sheet = page.getByRole("dialog", { name: "Nuevo gasto" });
  await expect(sheet).toBeVisible();
  await expect(sheet.getByRole("textbox", { name: "Monto del gasto (MXN)" })).toBeFocused();

  // Tabbing many times never leaves the sheet.
  for (let i = 0; i < 8; i += 1) await page.keyboard.press("Tab");
  expect(await sheet.evaluate((node) => node.contains(document.activeElement))).toBe(true);

  await page.keyboard.press("Escape");
  await expect(sheet).toBeHidden();
  await expect(opener).toBeFocused();
});

test("the sheet closes from its close button", async ({ page }) => {
  const layers = page.getByRole("region", { name: "Capas" });
  await layers.getByRole("button", { name: "Agregar gasto" }).click();
  const sheet = page.getByRole("dialog", { name: "Nuevo gasto" });

  await sheet.getByRole("button", { name: "Cerrar" }).click();

  await expect(sheet).toBeHidden();
});

test("the confirm dialog focuses the safe choice and closes with Escape", async ({ page }) => {
  const layers = page.getByRole("region", { name: "Capas" });
  const opener = layers.getByRole("button", { name: "Eliminar gasto" });
  await opener.click();

  const dialog = page.getByRole("alertdialog", { name: "¿Eliminar este gasto?" });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole("button", { name: "Cancelar" })).toBeFocused();

  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(opener).toBeFocused();
});

test("a notice appears in the notices region", async ({ page }) => {
  await page.getByRole("button", { name: "Mostrar aviso" }).click();

  await expect(page.getByText("Gasto guardado")).toBeVisible();
  await expect(page.getByRole("button", { name: "Deshacer" })).toBeVisible();
});

test("with reduced motion the sheet fades without sliding", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const layers = page.getByRole("region", { name: "Capas" });
  await layers.getByRole("button", { name: "Agregar gasto" }).click();
  const sheet = page.getByRole("dialog", { name: "Nuevo gasto" });
  await expect(sheet).toBeVisible();

  await page.keyboard.press("Escape");
  await expect(sheet).toBeHidden();

  // The closed state is where the slide would start from: no offset under reduced motion.
  const closedTranslate = await page
    .locator("dialog.yq-sheet")
    .evaluate((node) => getComputedStyle(node).translate);
  expect(closedTranslate).toBe("none");
});
