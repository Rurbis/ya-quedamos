import { expect, test, type Locator } from "@playwright/test";

const animationNames = (locator: Locator) =>
  locator.evaluate((node) => getComputedStyle(node).animationName);

test("settling a Plan shows ¡Ya quedaron! with sparks around the check", async ({ page }) => {
  await page.goto("/diseno/plan");
  await page.getByRole("button", { name: "Registrar pago" }).click();

  await expect(page.getByText("¡Ya quedaron!")).toBeVisible();
  const sparks = page.locator(".yq-spark");
  await expect(sparks).toHaveCount(10);
  await expect(sparks.first()).toHaveCSS("display", "block");
  expect(await animationNames(sparks.first())).toContain("yq-spark-fly");
});

test("confirming a payment pops its new state in", async ({ page }) => {
  await page.goto("/diseno/plan");
  await page.getByRole("button", { name: "Confirmar" }).click();

  const badge = page.getByText("Confirmado", { exact: true });
  await expect(badge).toBeVisible();
  expect(await animationNames(badge)).toBe("yq-grow-in");
});

test.describe("with reduced motion", () => {
  test.beforeEach(async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/diseno/plan");
  });

  test("the celebration only fades: no sparks, nothing grows", async ({ page }) => {
    await page.getByRole("button", { name: "Registrar pago" }).click();

    await expect(page.getByText("¡Ya quedaron!")).toBeVisible();
    await expect(page.locator(".yq-spark").first()).toHaveCSS("display", "none");
    expect(await animationNames(page.locator(".yq-celebrate-badge"))).toBe("yq-fade-in");
    expect(await animationNames(page.getByText("¡Ya quedaron!"))).toBe("yq-fade-in");
  });

  test("a new row fades in without sliding", async ({ page }) => {
    await page.getByRole("button", { name: "Agregar", exact: true }).click();
    await page.getByRole("button", { name: "Agregar gasto" }).click();

    const names = await animationNames(page.locator("li.yq-enter"));
    expect(names).toContain("yq-fade-in");
    expect(names).not.toContain("yq-drop-in");
  });

  test("a confirmed state fades in without growing", async ({ page }) => {
    await page.getByRole("button", { name: "Confirmar" }).click();

    expect(await animationNames(page.getByText("Confirmado", { exact: true }))).toBe("yq-fade-in");
  });
});
