import { expect, test, type Locator, type Page } from "@playwright/test";
import { createPerson } from "./accounts";
import { skipEntrance } from "./helpers";
import { callDatabase, newInvite, newPlan } from "./plans";

const animationNames = (locator: Locator) =>
  locator.evaluate((node) => getComputedStyle(node).animationName);

const entrance = (page: Page) => page.locator(".yq-splash");

/** Confirms Luis's payment and registers Sofía's: nobody owes anything after that. */
async function settlePlan(page: Page) {
  await page.getByRole("button", { name: "Confirmar" }).click();
  await page.getByRole("button", { name: "Registrar pago" }).click();
  const sheet = page.getByRole("dialog", { name: "¿Quién te pagó?" });
  await sheet.getByRole("button", { name: "Sofía Ruiz" }).click();
  await expect(sheet).toBeHidden();
}

// WebKit used to crash in these two: see overflow-y in globals.css, and plan-travel.tsx.
test("going from a short screen back to a longer one keeps the app alive", async ({
  page,
  context,
}) => {
  await skipEntrance(page);
  const ana = await createPerson("Ana");
  const id = await newPlan(ana);
  await ana.enter(context);
  await page.goto(`/planes/${id}/actividad`);
  await expect(page.getByText("Creaste el Plan")).toBeVisible();
  await page.getByRole("link", { name: "Regresar a Viaje a la playa" }).click();
  await expect(page.getByText("Aquí van los gastos")).toBeVisible();
});

test("closing a sheet in a Plan that was not opened from its card keeps the app alive", async ({
  page,
  context,
}) => {
  await skipEntrance(page);
  const ana = await createPerson("Ana");
  const luis = await createPerson("Luis");
  const id = await newPlan(ana);
  const token = await newInvite(ana, id);
  await callDatabase(luis.client.rpc("request_to_join", { token }));
  await ana.enter(context);
  await page.goto("/planes");
  await page.getByRole("link", { name: /Luis Quiere unirse a/ }).click();
  await page.getByRole("button", { name: "Contestar a Luis" }).click();
  const sheet = page.getByRole("dialog", { name: "Luis quiere unirse" });
  await expect(sheet).toBeVisible();
  await sheet.getByRole("button", { name: "Cerrar" }).click();
  await expect(sheet).toBeHidden();
  await expect(page.getByRole("button", { name: "Contestar a Luis" })).toBeVisible();
});

/** Stops the travel from a card to its Plan near its end, when everything on the screen has appeared. */
async function stopTravels(page: Page) {
  await page.addInitScript(() => {
    const start = document.startViewTransition.bind(document);
    document.startViewTransition = (options) => {
      const transition = start(options);
      void transition.ready.then(() => {
        for (const animation of document.getAnimations()) {
          animation.pause();
          animation.currentTime = 450;
        }
        document.documentElement.dataset.stopped = "true";
      });
      return transition;
    };
  });
}

/** The color that is painted in the middle of the top edge of something, just inside of it. */
async function colorAtTheTop(page: Page, locator: Locator) {
  const { x, y, width } = (await locator.boundingBox()) ?? { x: 0, y: 0, width: 0 };
  const clip = { x: Math.round(x + width / 2), y: Math.round(y) + 6, width: 1, height: 1 };
  const png = (await page.screenshot({ clip, scale: "css" })).toString("base64");
  return page.evaluate(async (source) => {
    const bytes = Uint8Array.from(atob(source), (letter) => letter.charCodeAt(0));
    const image = await createImageBitmap(new Blob([bytes], { type: "image/png" }));
    const canvas = document.createElement("canvas").getContext("2d");
    canvas?.drawImage(image, 0, 0);
    return [...(canvas?.getImageData(0, 0, 1, 1).data ?? [])];
  }, png);
}

for (const covered of ["Esperan tu respuesta", "Saldo del Plan"]) {
  test(`the ticket goes under "${covered}" while its Plan opens`, async ({ page, context }) => {
    await skipEntrance(page);
    const ana = await createPerson("Ana");
    const id = await newPlan(ana);
    if (covered === "Esperan tu respuesta") {
      const luis = await createPerson("Luis");
      const token = await newInvite(ana, id);
      await callDatabase(luis.client.rpc("request_to_join", { token }));
    }
    await ana.enter(context);
    const card = page.getByRole("region", { name: covered });

    await page.goto(`/planes/${id}`);
    await expect(card).toBeVisible();
    await card.evaluate((node) => Promise.all(node.getAnimations().map((each) => each.finished)));
    const color = await colorAtTheTop(page, card);

    await stopTravels(page);
    await page.goto("/planes");
    await page.locator("a:has(.yq-plan-face)").click();
    await expect(page.locator("html[data-stopped]")).toBeAttached();
    expect(await colorAtTheTop(page, card)).toEqual(color);
  });
}

test("the card of the balance does not cover the button to add while its Plan opens", async ({
  page,
  context,
}) => {
  await skipEntrance(page);
  // A small phone on its side: the card reaches the button.
  await page.setViewportSize({ width: 667, height: 375 });
  const ana = await createPerson("Ana");
  const id = await newPlan(ana);
  await ana.enter(context);
  const add = page.getByRole("button", { name: "Agregar gasto" });
  await page.goto(`/planes/${id}`);
  await expect(add).toBeVisible();
  const color = await colorAtTheTop(page, add);

  await stopTravels(page);
  await page.goto("/planes");
  await page.locator("a:has(.yq-plan-face)").click();
  await expect(page.locator("html[data-stopped]")).toBeAttached();
  expect(await colorAtTheTop(page, add)).toEqual(color);
});

test.describe("the entrance", () => {
  test("plays once per visit, then leaves the app in the open", async ({ page }) => {
    await page.goto("/diseno/planes");
    await expect(entrance(page)).toBeVisible();
    await expect(entrance(page)).toBeHidden();
    await expect(page.getByRole("heading", { level: 1, name: "Tus Planes" })).toBeVisible();

    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("data-yq-opened");
    await expect(entrance(page)).toBeHidden();
  });

  test("a tap skips it", async ({ page }) => {
    await page.goto("/diseno/planes");
    await entrance(page).click();
    await expect(page.locator("html")).toHaveAttribute("data-yq-opened");
    await expect(entrance(page)).toBeHidden();
  });

  test("leaves on its own when JavaScript never arrives", async ({ browser }) => {
    const context = await browser.newContext({ javaScriptEnabled: false });
    const page = await context.newPage();
    await page.goto("/diseno/planes");
    await expect(entrance(page)).toBeHidden({ timeout: 8000 });
    await context.close();
  });
});

test.describe("inside the app", () => {
  test.beforeEach(async ({ page }) => {
    await skipEntrance(page);
  });

  test("the last payment fills the screen with ¡Ya quedaron!", async ({ page }) => {
    await page.goto("/diseno/plan");
    await settlePlan(page);

    const party = page.getByRole("dialog", { name: "¡Ya quedaron!" });
    await expect(party).toBeVisible();
    await expect(party).toContainText("4 gastos, $5,460.00 entre 6 amigos");
    await expect(party.getByRole("button", { name: "Listo" })).toBeFocused();
    await expect(page.locator(".yq-confetti")).toHaveCount(36);
    expect(await party.boundingBox()).toMatchObject({ x: 0, y: 0, ...page.viewportSize() });

    await page.keyboard.press("Escape");
    await expect(party).toBeHidden();
    await expect(page.getByRole("button", { name: "Empezar de nuevo" })).toBeFocused();
    await expect(page.getByRole("region", { name: "Saldo del Plan" })).toContainText(
      "Todos están a mano",
    );
  });

  test("confirming a payment pops its new state in", async ({ page }) => {
    await page.goto("/diseno/plan");
    await page.getByRole("button", { name: "Confirmar" }).click();

    const badge = page.getByText("Confirmado", { exact: true });
    await expect(badge).toBeVisible();
    expect(await animationNames(badge)).toBe("yq-pop-in");
    await expect(page.getByRole("region", { name: "Te deben" })).toContainText("Falta 1 pago");
  });

  test("the ticket travels from the card to the Plan", async ({ page }) => {
    await page.goto("/diseno/planes");
    const travels = page.evaluate(
      () =>
        new Promise<boolean>((resolve) => {
          const start = performance.now();
          const look = () => {
            const seen = document
              .getAnimations()
              .some(
                ({ effect }) =>
                  effect instanceof KeyframeEffect &&
                  effect.pseudoElement?.includes("plan-ticket-playa"),
              );
            if (seen || performance.now() - start > 8000) resolve(seen);
            else requestAnimationFrame(look);
          };
          look();
        }),
    );
    await page.getByRole("link", { name: /Viaje a la playa/ }).click();

    expect(await travels).toBe(true);
    await expect(page).toHaveURL(/\/diseno\/plan$/);
  });
});

test.describe("with reduced motion", () => {
  test.beforeEach(async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
  });

  test("there is no entrance and amounts change without rolling", async ({ page }) => {
    await page.goto("/diseno/planes");
    await expect(entrance(page)).toBeHidden();
    await expect(page.locator(".yq-roll-strip").first()).toHaveCSS("transition-duration", "0s");
  });

  test("the celebration only fades: no confetti, nothing jumps", async ({ page }) => {
    await page.goto("/diseno/plan");
    await settlePlan(page);

    await expect(page.getByRole("dialog", { name: "¡Ya quedaron!" })).toBeVisible();
    await expect(page.locator(".yq-confetti").first()).toHaveCSS("display", "none");
    for (const part of [".yq-party-ticket", ".yq-party-text", ".yq-party-action"]) {
      expect(await animationNames(page.locator(part)), part).toBe("yq-fade-in");
    }
  });

  test("a new row and a confirmed state fade in without moving", async ({ page }) => {
    await page.goto("/diseno/plan");
    await page.getByRole("button", { name: "Confirmar" }).click();
    expect(await animationNames(page.getByText("Confirmado", { exact: true }))).toBe("yq-fade-in");

    await page.getByRole("button", { name: "Agregar gasto" }).click();
    await page.getByRole("textbox", { name: "Monto del gasto (MXN)" }).fill("90");
    await page.getByRole("button", { name: "Guardar gasto" }).click();
    const row = page.locator("li.yq-enter");
    expect(await animationNames(row)).toBe("yq-fade-in");
    expect(await animationNames(row.locator(".yq-enter-icon"))).toBe("none");
  });
});
