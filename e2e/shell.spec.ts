import { expect, test } from "@playwright/test";

test.describe("on a 360 px phone", () => {
  test.use({ viewport: { width: 360, height: 740 } });

  test("the main navigation is a bottom bar that marks the current section", async ({ page }) => {
    await page.goto("/planes");
    const nav = page.getByRole("navigation", { name: "Principal" });

    await expect(nav.getByRole("link")).toHaveText(["Planes", "Avisos", "Ajustes"]);
    await expect(nav.getByRole("link", { name: "Planes" })).toHaveAttribute("aria-current", "page");
    const box = await nav.boundingBox();
    expect(box).not.toBeNull();
    expect(box?.width).toBe(360);
    expect((box?.y ?? 0) + (box?.height ?? 0)).toBeCloseTo(740, 0);

    await nav.getByRole("link", { name: "Avisos" }).click();
    await expect(page).toHaveURL(/\/notificaciones$/);
    await expect(page.getByRole("heading", { level: 1, name: "Avisos" })).toBeVisible();
    await expect(nav.getByRole("link", { name: "Avisos" })).toHaveAttribute("aria-current", "page");
    await expect(nav.getByRole("link", { name: "Planes" })).not.toHaveAttribute("aria-current");
  });

  test("no screen scrolls sideways", async ({ page }) => {
    for (const path of ["/planes", "/notificaciones", "/ajustes", "/diseno/plan"]) {
      await page.goto(path);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow, path).toBe(0);
    }
  });

  test("the + button floats above the bottom bar and opens its two actions", async ({ page }) => {
    await page.goto("/diseno/plan");
    const add = page.getByRole("button", { name: "Agregar", exact: true });
    const nav = page.getByRole("navigation", { name: "Principal" });
    const addBox = await add.boundingBox();
    const navBox = await nav.boundingBox();
    expect((addBox?.y ?? 0) + (addBox?.height ?? 0)).toBeLessThanOrEqual(navBox?.y ?? 0);

    await add.click();
    await expect(add).toHaveAttribute("aria-expanded", "true");
    await expect(page.getByRole("button", { name: "Agregar gasto" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Escanear ticket" })).toBeVisible();

    await page.keyboard.press("Escape");
    await expect(page.getByRole("button", { name: "Agregar gasto" })).toBeHidden();
    await expect(add).toHaveAttribute("aria-expanded", "false");
  });

  test("the theme options fit with room to spare", async ({ page }) => {
    await page.goto("/ajustes");
    // At least 8 px free in every option: fonts render a few pixels wider on some systems, so a
    // fit that only works to the pixel here would clip elsewhere (it did on the Linux CI runner).
    const spare = await page
      .getByRole("group", { name: "Tema" })
      .locator("label")
      .evaluateAll((labels) =>
        labels.map((label) => {
          const style = getComputedStyle(label);
          const inner =
            label.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
          const text = label.querySelector("span")?.scrollWidth ?? 0;
          const icon = label.querySelector("svg");
          const iconRoom =
            icon && getComputedStyle(icon).display !== "none"
              ? icon.getBoundingClientRect().width + parseFloat(style.columnGap)
              : 0;
          return inner - text - iconRoom;
        }),
      );
    expect(Math.min(...spare)).toBeGreaterThanOrEqual(8);
  });
});

test.describe("on a wide screen", () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test("the navigation becomes an 88 px side rail and the content is centered", async ({
    page,
  }) => {
    await page.goto("/diseno/plan");
    const nav = await page.getByRole("navigation", { name: "Principal" }).boundingBox();
    expect(nav).toMatchObject({ x: 0, y: 0, width: 88, height: 800 });

    const add = await page.getByRole("button", { name: "Agregar", exact: true }).boundingBox();
    expect((add?.x ?? 0) + (add?.width ?? 0)).toBeLessThanOrEqual(88);

    const column = await page.locator("#contenido > div").boundingBox();
    expect(column?.width).toBe(640);
    const room = 1280 - 88 - 640;
    expect(Math.abs((column?.x ?? 0) - 88 - room / 2)).toBeLessThanOrEqual(10);
  });
});

test("adding an expense closes the menu, returns focus and highlights the new row", async ({
  page,
}) => {
  await page.goto("/diseno/plan");
  const add = page.getByRole("button", { name: "Agregar", exact: true });
  await add.click();
  await page.getByRole("button", { name: "Agregar gasto" }).click();

  await expect(page.getByRole("button", { name: "Agregar gasto" })).toBeHidden();
  await expect(add).toBeFocused();
  await expect(page.locator("li.yq-enter")).toContainText("Café de la mañana");
  await expect(page.getByText("Gasto guardado")).toBeVisible();
});

test("the skip link jumps past the navigation to the content", async ({ page }) => {
  await page.goto("/planes");
  await page.keyboard.press("Tab");
  const skip = page.getByRole("link", { name: "Saltar al contenido" });
  await expect(skip).toBeFocused();

  await page.keyboard.press("Enter");
  await expect(page.locator("#contenido")).toBeFocused();
});
