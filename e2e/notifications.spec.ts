import type { Page } from "@playwright/test";
import { createPerson } from "./accounts";
import { expect, skipEntrance, test } from "./helpers";
import { callDatabase, joinPlan, newExpense, newPlan } from "./plans";
import {
  allowNotifications,
  newPushDevice,
  readPush,
  receivedPushes,
  standInForPushService,
  type PushDevice,
} from "./push";

// SPEC-notifications.md §9. Who receives what is tested in supabase/tests/notifications.test.sql.

test.beforeEach(async ({ page }) => {
  await skipEntrance(page);
});

/** Waits until the choices in Ajustes reach the database. */
const saved = (page: Page) =>
  page.waitForResponse(
    (response) => response.url().endsWith("/rpc/save_notification_settings") && response.ok(),
  );

const avisos = (page: Page) =>
  page.getByRole("navigation", { name: "Principal" }).getByRole("link", { name: /^Avisos/ });

test("the bell lights up by itself and leads to what happened", async ({ page, context }) => {
  const errors: string[] = [];
  page.on("pageerror", ({ message }) => errors.push(message));
  const ana = await createPerson("Ana");
  const luis = await createPerson("Luis");
  const id = await newPlan(ana, { name: "Depa" });
  await joinPlan(ana, luis, id);

  // He finds out that Ana let him in, and it takes him to the Plan.
  await luis.enter(context);
  await page.goto("/planes");
  await expect(page.getByRole("heading", { name: "Planes" })).toBeVisible();
  await expect(avisos(page)).toHaveAccessibleName("Avisos, 1 nuevo");
  await avisos(page).click();
  await page.getByRole("link", { name: /Ana te aceptó en el Plan/ }).click();
  await expect(page).toHaveURL(`/planes/${id}`);
  await page.goto("/planes");
  await expect(avisos(page)).toHaveAccessibleName("Avisos");

  // Ana adds one from her phone: Luis sees it without reloading.
  await newExpense(ana, id, { description: "Tacos", amountMinor: 48_000 });
  await expect(avisos(page)).toHaveAccessibleName("Avisos, 1 nuevo");
  await expect(avisos(page).locator("[data-count]")).toHaveAttribute("data-count", "1");

  await avisos(page).click();
  await expect(page.getByRole("heading", { name: "Avisos" })).toBeVisible();
  const notice = page.getByRole("link", { name: /Ana agregó «Tacos»/ });
  await expect(notice).toContainText("$480.00");
  await expect(notice).toContainText("Depa");
  await expect(notice).toContainText("Nuevo:");
  // Opening Avisos reads them, and the mark stays while the screen is open.
  await expect(avisos(page)).toHaveAccessibleName("Avisos");
  await expect(notice).toContainText("Nuevo:");

  // A second one arrives while the screen is open.
  await newExpense(ana, id, { description: "Pizza", amountMinor: 32_000 });
  await expect(page.getByRole("link", { name: /Ana agregó «Pizza»/ })).toBeVisible();
  await expect(avisos(page)).toHaveAccessibleName("Avisos");

  await notice.click();
  const details = page.getByRole("dialog", { name: "Tacos" });
  await expect(details).toBeVisible();
  await expect(details).toContainText("$480.00");
  await details.getByRole("button", { name: "Cerrar" }).click();
  await expect(details).toBeHidden();

  await page.goto("/notificaciones");
  await expect(page.getByRole("link", { name: /Ana agregó «Tacos»/ })).not.toContainText("Nuevo:");
  expect(errors).toEqual([]);
});

test("with nothing yet, it says what will arrive", async ({ page, context }) => {
  const sofia = await createPerson("Sofía");
  await sofia.enter(context);
  await page.goto("/notificaciones");
  await expect(page.getByText("No tienes avisos", { exact: true })).toBeVisible();
  await expect(page.getByText(/agregue un gasto, te pague o te recuerde un pago/)).toBeVisible();
  await expect(page.getByRole("link", { name: "Elegir qué avisos recibo" })).toHaveAttribute(
    "href",
    "/ajustes#avisos",
  );
});

test("whoever does something does not hear of it", async ({ page, context }) => {
  const ana = await createPerson("Ana");
  const id = await newPlan(ana, { name: "Solo" });
  await newExpense(ana, id, { description: "Café" });
  await ana.enter(context);
  await page.goto("/notificaciones");
  await expect(page.getByText("No tienes avisos", { exact: true })).toBeVisible();
  await expect(avisos(page)).toHaveAccessibleName("Avisos");
});

test("turning a group off in the app stops it there", async ({ page, context }) => {
  const ana = await createPerson("Ana");
  const luis = await createPerson("Luis");
  const id = await newPlan(ana, { name: "Depa" });
  await joinPlan(ana, luis, id);

  await luis.enter(context);
  await page.goto("/notificaciones");
  await page.getByRole("link", { name: "Elegir qué avisos recibo" }).click();
  await expect(page).toHaveURL(/\/ajustes#avisos$/);
  const inApp = page.getByRole("group", { name: "En la app" });
  const expenses = inApp.getByRole("switch", { name: "Gastos nuevos" });
  await expect(expenses).toBeInViewport();
  await expect(expenses).toBeChecked();
  await expect(
    page
      .getByRole("group", { name: "Como notificación" })
      .getByRole("switch", { name: "Gastos nuevos" }),
  ).toBeChecked();

  // It saves at once, and stays off after reloading.
  await Promise.all([saved(page), expenses.click()]);
  await expect(expenses).not.toBeChecked();
  await page.reload();
  await expect(expenses).not.toBeChecked();
  await expect(inApp.getByRole("switch", { name: "Pagos" })).toBeChecked();

  await newExpense(ana, id, { description: "Tacos" });
  await Promise.all([saved(page), expenses.click()]);
  await expect(expenses).toBeChecked();
  await newExpense(ana, id, { description: "Pizza" });

  await avisos(page).click();
  await expect(page.getByRole("link", { name: /Ana agregó «Pizza»/ })).toBeVisible();
  await expect(page.getByRole("link", { name: /Ana agregó «Tacos»/ })).toHaveCount(0);
});

test("whoever is owed reminds whoever owes, once a day", async ({ page, context }) => {
  const ana = await createPerson("Ana");
  const luis = await createPerson("Luis");
  const id = await newPlan(ana, { name: "Depa", emoji: "🏠" });
  await joinPlan(ana, luis, id);
  await callDatabase(ana.client.rpc("add_pending_member", { plan_id: id, name: "Pepe" }));
  await newExpense(ana, id, { description: "Súper", amountMinor: 90_000 });

  await ana.enter(context);
  await page.goto(`/planes/${id}?ver=saldos`);
  const missing = page.getByRole("listitem").filter({ hasText: "Luis te paga" });
  await expect(missing).toContainText("$300.00");

  // WhatsApp opens with the message written, for anyone; the app only reminds those with an account.
  const whatsapp = missing.getByRole("link", { name: "Recordar a Luis por WhatsApp" });
  const message = new URL((await whatsapp.getAttribute("href")) ?? "").searchParams.get("text");
  expect(message).toContain("Hola, Luis. En 🏠 Depa te toca pagarme $300.00.");
  expect(message).toContain(`/planes/${id}?ver=saldos`);
  const pepe = page.getByRole("listitem").filter({ hasText: "Pepe te paga" });
  await expect(pepe.getByRole("link", { name: "Recordar a Pepe por WhatsApp" })).toBeVisible();
  await expect(pepe.getByRole("button", { name: /Recordar/ })).toHaveCount(0);

  await missing.getByRole("button", { name: "Recordar a Luis" }).click();
  await expect(page.getByText("Le avisamos a Luis")).toBeVisible();
  await expect(missing).toContainText(/Ya le recordaste\. Puedes otra vez mañana a las/);
  await expect(missing.getByRole("button", { name: "Recordar a Luis" })).toHaveCount(0);
  await expect(whatsapp).toBeVisible();

  // Luis gets it, with what he owes in the Plan, and it leads to Saldos.
  await context.clearCookies();
  await luis.enter(context);
  await page.goto("/notificaciones");
  const notice = page.getByRole("link", { name: /Ana te recuerda lo que debes/ });
  await expect(notice).toContainText("Debes $300.00");
  await notice.click();
  await expect(page).toHaveURL(new RegExp(`/planes/${id}\\?ver=saldos$`));
  const mine = page.getByRole("listitem").filter({ hasText: "Le pagas a Ana" });
  await expect(mine).toContainText("$300.00");
  await expect(mine.getByRole("button", { name: /Recordar/ })).toHaveCount(0);
});

const thisDevice = (page: Page) =>
  page
    .getByRole("group", { name: "Como notificación" })
    .getByRole("switch", { name: "Avisos en este dispositivo" });

/** Waits until the push reaches the device. */
async function nextPush(device: PushDevice, count = 1) {
  await expect
    .poll(async () => (await receivedPushes(device)).length, { timeout: 15_000 })
    .toBe(count);
  return (await receivedPushes(device)).at(-1);
}

test("a push reaches the device encrypted, and says what the bell says", async ({
  page,
  context,
  browserName,
}) => {
  test.skip(browserName !== "chromium", "Safari only pushes to the app on the Home Screen");
  const ana = await createPerson("Ana");
  const luis = await createPerson("Luis");
  const id = await newPlan(ana, { name: "Depa", emoji: "🏠" });
  await joinPlan(ana, luis, id);
  await newExpense(ana, id, { description: "Súper", amountMinor: 90_000 });
  const phone = await newPushDevice();
  await allowNotifications(context);
  await standInForPushService(context, phone);

  // Luis turns them on in his phone: off until he taps, and the app subscribes with its own key.
  await luis.enter(context);
  await page.goto("/ajustes#avisos");
  await expect(thisDevice(page)).toBeEnabled();
  await expect(thisDevice(page)).not.toBeChecked();
  await expect(
    page.getByText("Apagados aquí. Al activarlos, tu navegador te pedirá permiso."),
  ).toBeVisible();
  await Promise.all([
    page.waitForResponse((r) => r.url().endsWith("/rpc/save_push_subscription") && r.ok()),
    thisDevice(page).click(),
  ]);
  await expect(page.getByText("Listo. Te llegarán aquí.")).toBeVisible();
  await expect(thisDevice(page)).toBeChecked();
  expect(await page.evaluate(() => sessionStorage.getItem("test-push-key"))).toBe(
    process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY,
  );
  await page.reload();
  await expect(thisDevice(page)).toBeChecked();
  await expect(page.getByText("Encendidos en este celular o computadora.")).toBeVisible();

  // Ana reminds him from her phone: the push goes at once, only he can read it, and it opens Saldos.
  await context.clearCookies();
  await ana.enter(context);
  await page.goto(`/planes/${id}?ver=saldos`);
  await page
    .getByRole("listitem")
    .filter({ hasText: "Luis te paga" })
    .getByRole("button", { name: "Recordar a Luis" })
    .click();
  await expect(page.getByText("Le avisamos a Luis")).toBeVisible();
  const push = await nextPush(phone);
  expect(push?.ttl).toBe("86400");
  expect(await readPush(push!, phone)).toEqual({
    title: "Ana te recuerda lo que debes",
    body: "Debes $450.00 · 🏠 Depa",
    url: `/planes/${id}?ver=saldos`,
    tag: expect.stringMatching(/^notice-\d+$/),
  });

  // Turned off, nothing more arrives.
  await context.clearCookies();
  await luis.enter(context);
  await page.goto("/ajustes#avisos");
  await expect(thisDevice(page)).toBeChecked();
  await Promise.all([
    page.waitForResponse((r) => r.url().endsWith("/rpc/forget_push_subscription") && r.ok()),
    thisDevice(page).click(),
  ]);
  await expect(thisDevice(page)).not.toBeChecked();
  await newExpense(ana, id, { description: "Luz", amountMinor: 20_000 });
  await page.request.post("/api/push", {
    headers: { Authorization: `Bearer ${ana.session.access_token}` },
  });
  expect(await receivedPushes(phone)).toHaveLength(1);
});

test("the service worker turns each push into a notice", async ({ page, context, browserName }) => {
  test.skip(browserName !== "chromium", "Pushes are delivered through Chrome's DevTools protocol");
  await allowNotifications(context);
  const sofia = await createPerson("Sofía");
  await sofia.enter(context);
  await page.goto("/ajustes#avisos");
  await expect(thisDevice(page)).toBeEnabled();

  // Headless Chrome cannot show notifications: the worker writes down what it would show.
  const worker = context.serviceWorkers()[0] ?? (await context.waitForEvent("serviceworker"));
  await worker.evaluate(() => {
    const scope = globalThis as unknown as {
      registration: ServiceWorkerRegistration;
      shown: unknown[];
    };
    scope.shown = [];
    scope.registration.showNotification = async (title, options) => {
      scope.shown.push({ title, ...options });
    };
  });

  const cdp = await context.newCDPSession(page);
  const registered = new Promise<string>((resolve) => {
    cdp.on("ServiceWorker.workerRegistrationUpdated", ({ registrations }) => {
      const found = registrations.find(({ isDeleted }) => !isDeleted);
      if (found) resolve(found.registrationId);
    });
  });
  await cdp.send("ServiceWorker.enable");
  const message = {
    title: "Ana agregó «Tacos»",
    body: "$480.00 · 🏠 Depa",
    url: "/planes/1?gasto=2",
    tag: "notice-7",
  };
  await cdp.send("ServiceWorker.deliverPushMessage", {
    origin: new URL(page.url()).origin,
    registrationId: await registered,
    data: JSON.stringify(message),
  });

  await expect
    .poll(() => worker.evaluate(() => (globalThis as unknown as { shown: unknown[] }).shown))
    .toEqual([
      {
        title: message.title,
        body: message.body,
        tag: message.tag,
        icon: "/icons/icon-192.png",
        badge: "/icons/badge-96.png",
        lang: "es-MX",
        data: { url: message.url },
      },
    ]);
});

test("where push cannot be turned on, Ajustes says why", async ({ page, context }, info) => {
  // A browser without Web Push: an iPhone outside the Home Screen, or an old one.
  await context.addInitScript(() => {
    Reflect.deleteProperty(window, "PushManager");
  });
  const sofia = await createPerson("Sofía");
  await sofia.enter(context);
  await page.goto("/ajustes#avisos");
  const push = page.getByRole("group", { name: "Como notificación" });
  await expect(push.getByText("Avisos en este dispositivo")).toBeVisible();
  await expect(push.getByRole("switch", { name: "Avisos en este dispositivo" })).toHaveCount(0);
  await expect(
    push.getByText(
      info.project.name === "iphone"
        ? /En iPhone y iPad llegan solo con Ya Quedamos en tu pantalla de inicio/
        : /Este navegador no puede recibirlos/,
    ),
  ).toBeVisible();
  // What arrives in the app is still chosen there.
  await expect(push.getByRole("switch", { name: "Gastos nuevos" })).toBeChecked();
});

test("blocked notifications are explained, not asked for again", async ({
  page,
  context,
  browserName,
}) => {
  test.skip(browserName !== "chromium", "Only Chrome lets the test block them");
  await context.addInitScript(() => {
    Object.defineProperty(Notification, "permission", { get: () => "denied" });
  });
  const sofia = await createPerson("Sofía");
  await sofia.enter(context);
  await page.goto("/ajustes#avisos");
  await expect(
    page.getByText(/Bloqueaste las notificaciones de Ya Quedamos en este navegador/),
  ).toBeVisible();
  await expect(thisDevice(page)).toHaveCount(0);
});
