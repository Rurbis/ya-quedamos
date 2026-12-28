import { createPerson } from "./accounts";
import { SCREENS, expect, skipEntrance, test } from "./helpers";

test.beforeEach(async ({ page }) => {
  await skipEntrance(page);
});

test.describe("on a 360 px phone", () => {
  test.use({ viewport: { width: 360, height: 740 } });

  test("the main navigation floats over the content and marks the current section", async ({
    page,
    openScreen,
  }) => {
    await openScreen("/planes");
    const nav = page.getByRole("navigation", { name: "Principal" });

    await expect(nav.getByRole("link")).toHaveText(["Planes", "Amigos", "Ajustes"]);
    await expect(nav.getByRole("link", { name: "Planes" })).toHaveAttribute("aria-current", "page");
    // 16 px from the side and from the bottom edge, with room for the + button.
    expect(await nav.boundingBox()).toMatchObject({ x: 16, width: 256, y: 740 - 16 - 62 });

    await nav.getByRole("link", { name: "Amigos" }).click();
    await expect(page).toHaveURL(/\/amigos$/);
    await expect(page.getByRole("heading", { level: 1, name: "Amigos" })).toBeVisible();
    await expect(nav.getByRole("link", { name: "Amigos" })).toHaveAttribute("aria-current", "page");
    await expect(nav.getByRole("link", { name: "Planes" })).not.toHaveAttribute("aria-current");
    // Where there is nothing to add, it takes the whole width.
    expect(await nav.boundingBox()).toMatchObject({ x: 16, width: 328 });
  });

  test("the bell is at the top of every screen, also after scrolling", async ({
    page,
    openScreen,
  }) => {
    const bell = page.getByRole("link", { name: /^Avisos/ });
    for (const path of [
      "/planes",
      "/planes?ver=papelera",
      "/planes/nuevo",
      "/planes/[plan]",
      "/planes/[plan]/actividad",
      "/planes/[plan]/graficas",
      "/planes/[plan]/ajustes",
      "/amigos",
      "/ajustes",
    ] as const) {
      await openScreen(path);
      await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
      await expect(bell, path).toBeInViewport({ ratio: 1 });
      const box = await bell.boundingBox();
      expect(box?.y, path).toBeLessThan(16);
      expect(box?.x, path).toBeGreaterThan(180);
    }
  });

  test("Avisos goes back to where the person was", async ({ page, openScreen }) => {
    await openScreen("/planes/[plan]?ver=saldos");
    const plan = page.url();
    await page.getByRole("link", { name: /^Avisos/ }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Avisos" })).toBeVisible();
    // Pressing the bell again does not lose the way back.
    await page.getByRole("link", { name: /^Avisos/ }).click();
    await page.getByRole("link", { name: "Regresar a tu Plan" }).click();
    await expect(page).toHaveURL(plan);
    await expect(page.getByRole("tab", { name: "Saldos" })).toHaveAttribute(
      "aria-selected",
      "true",
    );

    // Opened by itself, such as from a notification of the phone, it goes to the Plans.
    await openScreen("/notificaciones");
    await expect(page.getByRole("link", { name: "Regresar a tus Planes" })).toBeVisible();
  });

  test("no screen scrolls sideways", async ({ page, openScreen }) => {
    for (const path of SCREENS) {
      await openScreen(path);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow, path).toBe(0);
    }
  });

  test("the + button sits next to the bar and opens its two actions", async ({ page }) => {
    await page.goto("/diseno/planes");
    const add = page.getByRole("button", { name: "Agregar", exact: true });
    const nav = page.getByRole("navigation", { name: "Principal" });
    const addBox = await add.boundingBox();
    const navBox = await nav.boundingBox();
    expect(addBox?.x).toBeGreaterThanOrEqual((navBox?.x ?? 0) + (navBox?.width ?? 0) + 8);
    expect(addBox?.y).toBeCloseTo(navBox?.y ?? 0, 0);

    await add.click();
    await expect(add).toHaveAttribute("aria-expanded", "true");
    await expect(page.getByRole("button", { name: "Agregar gasto" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Escanear ticket" })).toBeVisible();

    await page.keyboard.press("Escape");
    await expect(page.getByRole("button", { name: "Agregar gasto" })).toBeHidden();
    await expect(add).toHaveAttribute("aria-expanded", "false");
  });

  test("inside a Plan its actions take the place of the bar", async ({ page }) => {
    await page.goto("/diseno/plan");
    await expect(page.getByRole("navigation", { name: "Principal" })).toBeHidden();

    const dock = page.getByRole("group", { name: "Acciones del Plan" });
    const box = await dock.boundingBox();
    expect(box).toMatchObject({ x: 0, width: 360 });
    expect((box?.y ?? 0) + (box?.height ?? 0)).toBeCloseTo(740, 0);
    await expect(dock.getByRole("button")).toHaveText(["Agregar gasto", "Registrar pago"]);

    // The end of the list scrolls clear of the dock.
    const last = page.getByText("Cabaña, una noche");
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    const lastBox = await last.boundingBox();
    expect((lastBox?.y ?? 0) + (lastBox?.height ?? 0)).toBeLessThan(box?.y ?? 0);
  });

  test("the theme options fit with room to spare", async ({ page, openScreen }) => {
    await openScreen("/ajustes");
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
    await page.goto("/diseno/planes");
    const nav = page.getByRole("navigation", { name: "Principal" });
    expect(await nav.boundingBox()).toMatchObject({ x: 0, y: 0, width: 88, height: 800 });

    const add = await page.getByRole("button", { name: "Agregar", exact: true }).boundingBox();
    expect((add?.x ?? 0) + (add?.width ?? 0)).toBeLessThanOrEqual(88);

    const column = await page.locator("#contenido > div").boundingBox();
    expect(column?.width).toBe(640);
    const room = 1280 - 88 - 640;
    expect(Math.abs((column?.x ?? 0) - 88 - room / 2)).toBeLessThanOrEqual(10);

    // The rail stays inside a Plan too: there is room for both.
    await page.goto("/diseno/plan");
    await expect(nav).toBeVisible();
    await expect(page.getByRole("group", { name: "Acciones del Plan" })).toBeVisible();
  });
});

test("an expense changes the balance, shows up in the list and returns the focus", async ({
  page,
}) => {
  await page.goto("/diseno/plan");
  const opener = page.getByRole("button", { name: "Agregar gasto" });
  await opener.click();

  const sheet = page.getByRole("dialog", { name: "Nuevo gasto" });
  const amount = sheet.getByRole("textbox", { name: "Monto del gasto (MXN)" });
  await expect(amount).toBeFocused();

  // Saving without an amount explains what is missing instead of doing nothing.
  await sheet.getByRole("button", { name: "Guardar gasto" }).click();
  await expect(sheet.getByText("Escribe cuánto fue, por ejemplo 150.50")).toBeVisible();
  await expect(amount).toBeFocused();

  await amount.fill("180");
  await expect(sheet.getByText("Pagaste tú, cada quien pone $30.00")).toBeVisible();
  await sheet.getByRole("textbox", { name: "¿En qué se fue?" }).fill("Café de la mañana");
  await sheet.getByRole("button", { name: "Guardar gasto" }).click();

  await expect(sheet).toBeHidden();
  await expect(opener).toBeFocused();
  await expect(page.locator("li.yq-enter")).toContainText("Café de la mañana");
  await expect(page.getByText("Gasto guardado")).toBeVisible();
  // Five friends owe you 30 more each: 1,250 + 150.
  await expect(page.getByRole("region", { name: "Te deben" })).toContainText("$1,400.00");
});

test("a sheet opened from the + menu gives the focus back to the + button", async ({ page }) => {
  await page.goto("/diseno/planes");
  const add = page.getByRole("button", { name: "Agregar", exact: true });
  await add.click();
  await page.getByRole("button", { name: "Agregar gasto" }).click();
  await expect(page.getByRole("dialog", { name: "Nuevo gasto" })).toBeVisible();

  await page.keyboard.press("Escape");
  await expect(add).toBeFocused();
});

test("an expense added from the list of Plans opens its Plan", async ({ page }) => {
  await page.goto("/diseno/planes");
  await page.getByRole("button", { name: "Agregar", exact: true }).click();
  await page.getByRole("button", { name: "Agregar gasto" }).click();
  const sheet = page.getByRole("dialog", { name: "Nuevo gasto" });
  await sheet.getByText("Transporte").click();
  const amount = sheet.getByRole("textbox", { name: "Monto del gasto (MXN)" });
  await amount.fill("60.5");
  await amount.press("Enter");

  await expect(page).toHaveURL(/\/diseno\/plan$/);
  await expect(page.getByRole("listitem").filter({ hasText: "Pagaste tú, $60.50" })).toContainText(
    "Transporte",
  );
});

test("the skip link jumps past the navigation to the content", async ({
  page,
  browserName,
  openScreen,
}) => {
  await openScreen("/planes");
  const skip = page.getByRole("link", { name: "Saltar al contenido" });
  // Safari leaves links out of the Tab order unless the person turns them on in its settings.
  if (browserName === "webkit") await skip.focus();
  else await page.keyboard.press("Tab");
  await expect(skip).toBeFocused();

  await page.keyboard.press("Enter");
  await expect(page.locator("#contenido")).toBeFocused();
});

test("a long name or email never takes a second line", async ({ page, context }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  const name = "María Guadalupe Hernández de la Torre";
  const person = await createPerson(name);
  await person.enter(context);

  const staysOnOneLine = async (text: string) => {
    const line = page.locator(".yq-one-line:visible", { hasText: text });
    await expect(line).toHaveAttribute("data-cut");
    const [box, size] = await Promise.all([
      line.boundingBox(),
      line.evaluate((element) => parseFloat(getComputedStyle(element).fontSize)),
    ]);
    expect(box?.height).toBeLessThan(size * 2);
  };
  await page.goto("/ajustes");
  await staysOnOneLine(name);
  await staysOnOneLine(person.email);
  await page.goto("/planes");
  await page.getByRole("button", { name: "Tu perfil" }).click();
  await staysOnOneLine(name);
  await staysOnOneLine(person.email);
});
