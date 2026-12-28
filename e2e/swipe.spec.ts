import type { Page } from "@playwright/test";
import { createPerson } from "./accounts";
import { expect, skipEntrance, test } from "./helpers";
import { newExpense, newPlan } from "./plans";
import { slide } from "./touch";

// Changing section with a finger (SPEC-design-system §6). What each movement means is tested in
// src/lib/gestures/swipe.test.ts.

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });
test.beforeEach(async ({ page }) => {
  await skipEntrance(page);
});

const LEFT = { from: [320, 560], to: [90, 566] } as const;
const RIGHT = { from: [90, 560], to: [320, 566] } as const;

const tab = (page: Page, name: string) => page.getByRole("tab", { name, exact: true });
const expectOpen = (page: Page, name: string) =>
  expect(tab(page, name)).toHaveAttribute("aria-selected", "true");

test("a finger goes through the sections of the Plans, one by one", async ({ page, context }) => {
  const ana = await createPerson("Ana");
  await newPlan(ana, { name: "Depa" });
  await ana.enter(context);
  await page.goto("/planes");
  await expect(page.getByRole("link", { name: /Depa/ })).toBeVisible();

  // Those that follow have nothing in them, and the finger works all the same.
  for (const [name, address] of [
    ["Ya quedaron", /ver=ya-quedaron/],
    ["Archivados", /ver=archivados/],
    ["Papelera", /ver=papelera/],
  ] as const) {
    await slide(page, LEFT);
    await expectOpen(page, name);
    await expect(page).toHaveURL(address);
    await expect(tab(page, name)).toBeInViewport({ ratio: 1 });
  }
  // There is nothing after the last one.
  await slide(page, LEFT);
  await expectOpen(page, "Papelera");

  await slide(page, RIGHT);
  await expectOpen(page, "Archivados");
  // The tabs still work, and the finger goes on from there.
  await tab(page, "Tus Planes").click();
  await slide(page, RIGHT);
  await expectOpen(page, "Tus Planes");
  await expect(page.getByRole("link", { name: /Depa/ })).toBeVisible();
});

test("only what goes clearly sideways changes the section", async ({ page, context }) => {
  const ana = await createPerson("Ana");
  await newPlan(ana, { name: "Depa" });
  await ana.enter(context);
  await page.goto("/planes");
  await expect(page.getByRole("link", { name: /Depa/ })).toBeVisible();

  // Up, short and slow, and from the side of the screen, which belongs to the phone.
  await slide(page, { from: [200, 600], to: [170, 420] });
  await slide(page, { from: [250, 560], to: [190, 562], ms: 900 });
  await slide(page, { from: [385, 560], to: [120, 562] });
  await page.waitForTimeout(300);
  await expectOpen(page, "Tus Planes");
  await expect(page).toHaveURL(/\/planes$/);

  // Letting go halfway leaves everything in its place.
  const panel = page.getByRole("tabpanel");
  await expect
    .poll(() => panel.evaluate((element) => element.getBoundingClientRect().left))
    .toBe(16);
});

test("inside a Plan it goes from the expenses to the balances", async ({ page, context }) => {
  const ana = await createPerson("Ana");
  const id = await newPlan(ana, { name: "Depa" });
  for (let day = 0; day < 9; day += 1) await newExpense(ana, id, { description: `Gasto ${day}` });
  await ana.enter(context);
  await page.goto(`/planes/${id}`);
  await expect(page.getByText("Gasto 0")).toBeVisible();

  // From the end of the expenses, the balances start at their beginning.
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await slide(page, { from: [320, 420], to: [90, 424] });
  await expectOpen(page, "Saldos");
  await expect(tab(page, "Saldos")).toBeInViewport({ ratio: 1 });
  await expect(page).toHaveURL(/ver=saldos/);

  const { y } = (await page.getByRole("tabpanel").boundingBox()) ?? { y: 0 };
  await slide(page, { from: [90, y + 40], to: [320, y + 44] });
  await expectOpen(page, "Gastos");
});

test("with less motion the sections change without sliding", async ({ page, context }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await (await createPerson("Ana")).enter(context);
  await page.goto("/planes");
  await expectOpen(page, "Tus Planes");
  const finger = await slide(page, { ...LEFT, hold: true });
  const moved = await page
    .getByRole("tabpanel")
    .evaluate((element) => getComputedStyle(element).translate);
  expect(moved).toBe("none");
  await finger.lift();
  await expectOpen(page, "Ya quedaron");
});
