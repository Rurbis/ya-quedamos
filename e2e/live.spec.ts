import type { WebSocketRoute } from "@playwright/test";
import { createPerson, type Device } from "./accounts";
import { expect, skipEntrance, test } from "./helpers";
import { callDatabase, joinPlan, newExpense, newPlan } from "./plans";

// Changes that others make, on the screen without reloading (SPEC-notifications.md §3). Who hears of
// each one is tested in supabase/tests/live_changes.test.sql.

test.beforeEach(async ({ page }) => {
  await skipEntrance(page);
});

async function anaAndLuis() {
  const [ana, luis] = await Promise.all([createPerson("Ana"), createPerson("Luis")]);
  const id = await newPlan(ana);
  await joinPlan(ana, luis, id);
  return { ana, luis, id };
}

test("everything changes by itself, also with every notice off", async ({ page, context }) => {
  const { ana, luis, id } = await anaAndLuis();
  await callDatabase(
    luis.client.rpc("save_notification_settings", {
      expenses_bell: false,
      expenses_push: false,
      payments_bell: false,
      payments_push: false,
      reminders_bell: false,
      reminders_push: false,
      requests_bell: false,
      requests_push: false,
    }),
  );
  await luis.enter(context);
  await page.goto(`/planes/${id}`);
  await expect(page.getByText("Sin gastos todavía")).toBeVisible();

  const tacos = page.getByRole("button", { name: /Tacos/ });
  const expense = await newExpense(ana, id, { description: "Tacos" });
  await expect(tacos).toBeVisible();
  await callDatabase(ana.client.rpc("delete_expense", { plan_id: id, expense_id: expense }));
  await expect(tacos).toBeHidden();
  await callDatabase(
    ana.client.rpc("update_plan", {
      plan_id: id,
      name: "Viaje al bosque",
      emoji: "🌲",
      currency: "MXN",
    }),
  );
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Viaje al bosque");

  // What Luis does on another device also shows here.
  await newExpense(luis, id, { description: "Leña" });
  await expect(page.getByRole("button", { name: /Leña/ })).toBeVisible();
});

test("it still hears after the phone froze it in the background", async ({ page, context }) => {
  // A phone cuts the connection of a page that nobody sees, and does not tell the page: the socket looks
  // open, and nothing goes through it.
  const alive = new Set<WebSocketRoute>();
  await page.routeWebSocket(/\/realtime\//, (socket) => {
    const server = socket.connectToServer();
    alive.add(socket);
    socket.onMessage((message) => {
      if (alive.has(socket)) server.send(message);
    });
    server.onMessage((message) => {
      if (alive.has(socket)) socket.send(message);
    });
  });
  await page.addInitScript(() => {
    let seen = true;
    Object.defineProperty(document, "visibilityState", {
      get: () => (seen ? "visible" : "hidden"),
    });
    Object.assign(window, {
      look: (looking: boolean) => {
        seen = looking;
        document.dispatchEvent(new Event("visibilitychange"));
      },
    });
  });
  const look = (looking: boolean) =>
    page.evaluate(
      (now) => (window as unknown as { look: (on: boolean) => void }).look(now),
      looking,
    );

  const { ana, luis, id } = await anaAndLuis();
  await luis.enter(context);
  await page.goto(`/planes/${id}`);
  await expect(page.getByText("Sin gastos todavía")).toBeVisible();
  await newExpense(ana, id, { description: "Gasolina" });
  await expect(page.getByRole("button", { name: /Gasolina/ })).toBeVisible();

  await look(false);
  alive.clear();
  await newExpense(ana, id, { description: "Casetas" });
  await page.waitForTimeout(5_500);
  await look(true);
  await expect(page.getByRole("button", { name: /Casetas/ })).toBeVisible();

  // Without a new connection, this one would take up to a minute.
  await page.waitForTimeout(2_000);
  await newExpense(ana, id, { description: "Hielo" });
  await expect(page.getByRole("button", { name: /Hielo/ })).toBeVisible();
});

test("nobody listens to what is somebody else's", async () => {
  const { ana, luis, id } = await anaAndLuis();
  const stranger = await createPerson("Beto");

  /** How it ends when somebody asks for the channel of a person. */
  async function join(who: Device, person: Device, isPrivate: boolean, onMessage: () => void) {
    await who.client.realtime.setAuth(who.session.access_token);
    const channel = who.client.channel(`person:${person.userId}`, {
      config: { private: isPrivate },
    });
    return new Promise<string>((resolve) => {
      channel.on("broadcast", { event: "*" }, onMessage).subscribe((status) => resolve(status));
    });
  }

  const heard: string[] = [];
  expect(await join(luis, luis, true, () => heard.push("Luis"))).toBe("SUBSCRIBED");
  expect(await join(stranger, luis, true, () => heard.push("Beto"))).toBe("CHANNEL_ERROR");
  // Without asking for a private one the server lets anybody in, but nothing is said there.
  await join(ana, luis, false, () => heard.push("Ana"));

  await newExpense(ana, id);
  await expect.poll(() => heard).toEqual(["Luis"]);
  await Promise.all([ana, luis, stranger].map(({ client }) => client.realtime.disconnect()));
});
