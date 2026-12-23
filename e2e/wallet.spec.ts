import type { Page } from "@playwright/test";
import { createPerson } from "./accounts";
import { expect, skipEntrance, test } from "./helpers";
import { callDatabase, newExpense, newPlan } from "./plans";

// SPEC-plans.md §3, the cards of "Tus Planes". The places of the cards: src/lib/plans/wallet.test.ts.

const LONG = "Concierto en el Foro Sol con toda la banda del trabajo";
const NAMES = ["Uno", "Dos", LONG.slice(0, 50), "Cuatro", "Cinco", "Seis", "Siete", "Ocho"];

type Seen = { name: string; shows: number; height: number; middle: boolean };

/** What a person sees of each card, from the first one that shows: its name and how much of it. */
const seen = (page: Page) =>
  page.evaluate<Seen[]>(() => {
    const stage = document.querySelector(".yq-wallet-stage");
    if (!stage) return [];
    const room = stage.getBoundingClientRect();
    const cards = [...stage.querySelectorAll(".yq-wallet-card")].map((card) => ({
      name: card.querySelector(".yq-plan-name .yq-one-line")?.textContent ?? "",
      box: card.getBoundingClientRect(),
    }));
    return cards
      .map(({ name, box }, index) => {
        const end = Math.min(cards[index + 1]?.box.top ?? Infinity, box.bottom, room.bottom);
        const shows = Math.max(end - Math.max(box.top, room.top), 0);
        return { name, shows, height: Math.round(box.height), middle: shows > box.height - 1 };
      })
      .filter(({ shows }) => shows > 1);
  });

const whole = async (page: Page) =>
  (await seen(page)).filter(({ middle }) => middle).map(({ name }) => name);

/** The page stops moving: the cards are where they will stay. */
async function rest(page: Page) {
  let last = "";
  await expect
    .poll(
      async () => {
        const now = JSON.stringify(await seen(page));
        const still = now === last;
        last = now;
        return still;
      },
      { intervals: [250] },
    )
    .toBe(true);
}

/** Scrolls until a card is the whole one, a little off so that it has to settle. */
async function scrollTo(page: Page, index: number) {
  await page.evaluate((to) => {
    const track = document.querySelector(".yq-wallet");
    const stage = document.querySelector(".yq-wallet-stage");
    if (!track || !stage) throw new Error("There is no card holder");
    const step = (track.clientHeight - stage.clientHeight) / (stage.children.length - 1);
    const start = track.getBoundingClientRect().top - parseFloat(getComputedStyle(stage).top);
    window.scrollBy(0, start + (to - 0.25) * step);
  }, index);
  await rest(page);
}

test.beforeEach(async ({ page, context }) => {
  await skipEntrance(page);
  const ana = await createPerson("Ana");
  // The last one made has the latest news, so it goes first.
  for (const name of [...NAMES].reverse()) await newPlan(ana, { name });
  const [first] = await callDatabase(ana.client.rpc("my_plans"));
  await newExpense(ana, first?.id ?? "");
  await ana.enter(context);
  await page.goto("/planes");
  await expect(page.locator(".yq-plan-name").first()).toBeVisible();
});

test("one card shows whole, and the others less the farther they are", async ({ page }) => {
  await scrollTo(page, 3);
  const cards = await seen(page);
  const at = cards.findIndex(({ middle }) => middle);
  expect(cards[at]?.name).toContain("Cuatro");
  // It is around the middle of what the cards take.
  expect(at).toBeGreaterThan(1);
  expect(cards.length - 1 - at).toBeGreaterThan(1);
  for (const side of [cards.slice(0, at).reverse(), cards.slice(at + 1)]) {
    const shows = side.map((card) => card.shows);
    expect(shows).toEqual([...shows].sort((a, b) => b - a));
    expect(shows[0]).toBeGreaterThan(44);
  }

  // All the cards measure the same, whatever they say, but for the one with the latest news.
  const heights = new Set(cards.filter(({ name }) => !name.includes("Uno")).map((c) => c.height));
  expect(heights.size).toBe(1);
  await scrollTo(page, 0);
  const latest = (await seen(page)).find(({ name }) => name.includes("Uno"));
  expect(latest?.height).toBeGreaterThan(Math.max(...heights));

  // One per row, from side to side, with the name at the top and on one line.
  const card = page.locator(".yq-wallet-card").first();
  const [box, list, name] = await Promise.all([
    card.boundingBox(),
    page.locator(".yq-wallet").boundingBox(),
    card.locator(".yq-plan-name").boundingBox(),
  ]);
  expect(box?.width).toBe(list?.width);
  expect((name?.y ?? 0) - (box?.y ?? 0)).toBeLessThan(10);
});

test("a long name fades at the end instead of taking another line", async ({ page }) => {
  await scrollTo(page, 2);
  const line = page.locator(".yq-plan-name .yq-one-line").filter({ hasText: "Concierto" });
  const short = page.locator(".yq-plan-name .yq-one-line").filter({ hasText: "Cuatro" });
  await expect(line).toBeVisible();
  const [long, other] = await Promise.all([line.boundingBox(), short.boundingBox()]);
  expect(long?.height).toBe(other?.height);
  await expect(short).not.toHaveAttribute("data-cut");
  const isCut = await line.evaluate((element) => element.scrollWidth > element.clientWidth + 1);
  if (isCut) await expect(line).toHaveAttribute("data-cut");
  else await expect(line).not.toHaveAttribute("data-cut");
  await expect(line).toHaveText(LONG.slice(0, 50));
});

test("a tap on the edge of a card brings it, and a tap on it opens it", async ({ page }) => {
  await scrollTo(page, 3);
  const far = (await seen(page)).filter(({ shows }) => shows < 40).at(-1);
  expect(far, "a card that barely shows").toBeDefined();
  const at = await page.evaluate((name) => {
    const cards = [...document.querySelectorAll(".yq-wallet-card")];
    const card = cards.find((each) => each.querySelector(".yq-one-line")?.textContent === name);
    const box = card?.getBoundingClientRect();
    return box ? { x: box.x + box.width / 2, y: box.y + 5 } : null;
  }, far?.name ?? "");
  await page.mouse.click(at?.x ?? 0, at?.y ?? 0);
  await rest(page);
  expect(await whole(page)).toEqual([far?.name]);
  await expect(page).toHaveURL(/\/planes$/);

  await page.getByRole("link", { name: new RegExp(`^${far?.name}`) }).click();
  await expect(page).toHaveURL(/\/planes\/[0-9a-f-]{36}$/);
  await page.goBack();
  await expect.poll(() => whole(page)).toEqual([far?.name]);
});

test("the keyboard goes through every card", async ({ page, isMobile }) => {
  test.skip(isMobile, "Phones have no Tab key");
  const order = page.getByRole("button", { name: /^Ordenados por/ });
  await order.focus();
  for (const name of NAMES) {
    await page.keyboard.press("Tab");
    await expect(page.locator(":focus")).toContainText(name);
    await expect.poll(() => whole(page)).toContain(name);
  }
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { name: "Ocho", exact: true })).toBeVisible();
});

test("without movement, the cards are a plain list", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(page.locator(".yq-wallet")).toHaveCount(0);
  const cards = page.getByRole("listitem").filter({ has: page.locator(".yq-plan-name") });
  await expect(cards).toHaveCount(NAMES.length);
  const boxes = await Promise.all((await cards.all()).map((card) => card.boundingBox()));
  boxes.reduce((before, box) => {
    expect(box?.y ?? 0).toBeGreaterThan((before?.y ?? 0) + (before?.height ?? 0));
    return box;
  });
});
