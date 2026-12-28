import AxeBuilder from "@axe-core/playwright";
import type { Browser, Page } from "@playwright/test";
import { createPerson, newEmail, readCode, type Device } from "./accounts";
import { askFriend, becomeFriends, friendCode, invitePerson } from "./friends";
import { expect, skipEntrance, test } from "./helpers";
import { callDatabase, joinPlan, newPlan } from "./plans";

// SPEC-friends.md §7. Who may do what is tested in supabase/tests/friends.test.sql and
// supabase/tests/person_invites.test.sql.

test.beforeEach(async ({ page }) => {
  await skipEntrance(page);
});

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const heading = (page: Page, name: string) => page.getByRole("heading", { name, exact: true });
const region = (page: Page, name: string) => page.getByRole("region", { name, exact: true });
/** Who is waiting for an answer of this person. */
async function loadRequests({ client }: Device) {
  const rows = await callDatabase(client.rpc("my_friend_requests"));
  return { received: rows.filter(({ is_mine }) => !is_mine).map(({ name }) => name) };
}
const sheetOf = (page: Page) => page.locator("dialog.yq-sheet[open]");

/** The phone of somebody else, open next to the one of the test. */
async function openPhone(browser: Browser, person: Device) {
  const context = await browser.newContext();
  await person.enter(context);
  const page = await context.newPage();
  await skipEntrance(page);
  return page;
}

test("two people become friends with a link, without reloading", async ({
  page,
  context,
  browser,
}) => {
  const [ana, beto] = await Promise.all([createPerson("Ana"), createPerson("Beto")]);
  await ana.enter(context);
  await page.goto("/planes");
  const nav = page.getByRole("navigation", { name: "Principal" });
  await nav.getByRole("link", { name: "Amigos" }).click();
  await expect(page.getByText("Aquí van tus amigos")).toBeVisible();
  await button(page, "Agregar amigos").click();
  await expect(page.getByRole("img", { name: "Código QR de tu link" })).toBeVisible();
  const link = await sheetOf(page).getByRole("textbox", { name: "Tu link" }).inputValue();
  expect(link).toMatch(/^http:\/\/localhost:3000\/amigo\/[\w-]{22}$/);
  await page.keyboard.press("Escape");

  const betosPage = await openPhone(browser, beto);
  await betosPage.goto(link);
  await expect(heading(betosPage, "Agrega a Ana")).toBeVisible();
  await button(betosPage, "Agregar a mis amigos").click();
  await expect(heading(betosPage, "Solicitud enviada")).toBeVisible();

  // Neither of them reloads from here on.
  await expect(region(page, "Solicitudes")).toContainText("Beto");
  await expect(nav.getByRole("link", { name: "Amigos, 1 solicitud" })).toBeVisible();
  await button(page, "Aceptar a Beto").click();
  await expect(region(page, "Tus amigos")).toContainText("Son amigos desde hoy");
  await expect(nav.getByRole("link", { name: "Amigos", exact: true })).toBeVisible();
  await expect(region(page, "Solicitudes")).toBeHidden();
  await expect(heading(betosPage, "Ya son amigos")).toBeVisible();

  // The link that was sent stops working when Ana changes it.
  await button(page, "Agregar").click();
  await sheetOf(page).getByRole("button", { name: "Cambiar mi link" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Cambiar" }).click();
  await expect(sheetOf(page).getByRole("textbox", { name: "Tu link" })).not.toHaveValue(link);
  await betosPage.context().close();
});

test("somebody without an account comes back to the link of their friend", async ({ page }) => {
  const ana = await createPerson("Ana");
  const email = newEmail();
  await page.goto(`/amigo/${await friendCode(ana)}`);
  await expect(heading(page, "Te mandaron un link de amistad")).toBeVisible();
  await page.getByLabel("Correo").fill(email);
  await button(page, "Crear mi cuenta").click();
  await page.getByLabel("Código").fill(await readCode(email));
  await page.getByLabel("Tu nombre o apodo").fill("Beto");
  await button(page, "Listo").click();
  await expect(heading(page, "Agrega a Ana")).toBeVisible();
});

test("a link says the same whether it is wrong or its owner takes no requests", async ({
  page,
  context,
}) => {
  const [ana, beto] = await Promise.all([createPerson("Ana"), createPerson("Beto")]);
  const code = await friendCode(ana);
  await ana.enter(context);
  await page.goto("/amigos");
  const takes = page.getByRole("switch", { name: "Recibir solicitudes de amistad" });
  await takes.click();
  await expect(takes).toHaveAttribute("aria-checked", "false");
  await page.reload();
  await expect(takes).toHaveAttribute("aria-checked", "false");

  await context.clearCookies();
  await beto.enter(context);
  const texts = new Set<string>();
  for (const dead of [code, "x".repeat(22), code.slice(0, 9)]) {
    await page.goto(`/amigo/${dead}`);
    await expect(heading(page, "Este link no sirve")).toBeVisible();
    texts.add(await page.getByRole("main").innerText());
  }
  expect(texts.size).toBe(1);
});

test("from a Plan they share to inviting to another one, and nobody sends a link", async ({
  page,
  context,
  browser,
}) => {
  const [ana, luis] = await Promise.all([createPerson("Ana"), createPerson("Luis")]);
  const shared = await newPlan(ana, { name: "Depa", emoji: "🏠" });
  await joinPlan(ana, luis, shared);

  // Luis is not an admin, and he can still see who Ana is.
  const luisPage = await openPhone(browser, luis);
  await luisPage.goto(`/planes/${shared}/ajustes`);
  await region(luisPage, "Miembros").getByRole("button", { name: /Ana/ }).click();
  const profile = sheetOf(luisPage);
  await expect(profile.getByRole("link", { name: /Depa/ })).toBeVisible();
  await expect(profile.getByText(ana.email)).toBeHidden();
  await expect(profile.getByRole("button", { name: /Sacar del Plan/ })).toBeHidden();
  await profile.getByRole("button", { name: "Agregar a mis amigos" }).click();
  await expect(profile.getByRole("button", { name: "Cancelar solicitud" })).toBeVisible();

  // Ana finds out in Avisos.
  await ana.enter(context);
  await page.goto("/notificaciones");
  await page.getByRole("link", { name: /Luis te mandó una solicitud de amistad/ }).click();
  await button(page, "Aceptar a Luis").click();
  await expect(region(page, "Tus amigos")).toContainText("Luis");
  await luisPage.goto("/planes");
  await expect(luisPage.getByRole("heading", { name: "Tus Planes" })).toBeVisible();

  // Three taps from the Plan (SPEC-friends §7).
  const dinner = await newPlan(ana, { name: "Cena", emoji: "🌮" });
  await page.goto(`/planes/${dinner}`);
  await button(page, "Invitar").click();
  await sheetOf(page)
    .getByRole("button", { name: /Invitar a tus amigos/ })
    .click();
  await sheetOf(page).getByRole("button", { name: "Invitar a Luis" }).click();
  await expect(sheetOf(page).getByText("Invitación enviada")).toBeVisible();

  await luisPage.getByRole("button", { name: /Ana te invitó a Cena/ }).click();
  await sheetOf(luisPage).getByRole("button", { name: "Unirme" }).click();
  await expect(luisPage).toHaveURL(new RegExp(`/planes/${dinner}$`));
  await expect(luisPage.getByRole("link", { name: "Actividad" })).toBeVisible();
  await luisPage.getByRole("link", { name: "Actividad" }).click();
  await expect(luisPage.getByText("Por invitación de Ana")).toBeVisible();
  await expect(luisPage.getByText("Ana invitó a Luis")).toBeVisible();
  await luisPage.context().close();
});

test("whoever is invited can take the place that was waiting for them, or say no", async ({
  page,
  context,
}) => {
  const [ana, juan] = await Promise.all([createPerson("Ana"), createPerson("Juan Pérez")]);
  await becomeFriends(ana, juan);
  const id = await newPlan(ana);
  await callDatabase(ana.client.rpc("add_pending_member", { plan_id: id, name: "Tío Juan" }));
  await ana.enter(context);
  await page.goto(`/planes/${id}/ajustes`);
  const sheet = sheetOf(page);
  const invite = async () => {
    await sheet.getByRole("button", { name: "Invitar a Juan Pérez" }).click();
    await sheet.getByText("Sí, es Tío Juan").click();
    await sheet.getByRole("button", { name: "Mandar invitación" }).click();
    await expect(sheet.getByText("Invitación enviada")).toBeVisible();
  };
  await button(page, "Invitar").click();
  await sheet.getByRole("button", { name: /Invitar a tus amigos/ }).click();
  await invite();
  await sheet.getByRole("button", { name: "Cancelar la invitación a Juan Pérez" }).click();
  await expect(sheet.getByText("Invitación enviada")).toBeHidden();
  await invite();

  await context.clearCookies();
  await juan.enter(context);
  await page.goto("/planes");
  await page.getByRole("button", { name: /Ana te invitó a Viaje a la playa/ }).click();
  await expect(sheet.getByText(/ya te habían agregado como Tío Juan/)).toBeVisible();
  await sheet.getByRole("button", { name: "Unirme" }).click();
  await page.getByRole("link", { name: "Ajustes del Plan" }).click();
  await expect(region(page, "Miembros")).toContainText("2 de 50");
  await expect(region(page, "Miembros")).not.toContainText("Tío Juan");

  // To the next one he says no.
  const other = await newPlan(ana, { name: "Cena" });
  await invitePerson(ana, other, juan);
  await page.goto("/planes");
  await page.getByRole("button", { name: /Ana te invitó a Cena/ }).click();
  await sheet.getByRole("button", { name: "No, gracias" }).click();
  await expect(page.getByText("No te uniste a Cena")).toBeVisible();
  await expect(region(page, "En espera")).toBeHidden();

  await context.clearCookies();
  await ana.enter(context);
  await page.goto(`/planes/${other}/ajustes`);
  await button(page, "Invitar").click();
  await sheet.getByRole("button", { name: /Invitar a tus amigos/ }).click();
  await expect(sheet.getByText("Dijo que no hace poco")).toBeVisible();
  await expect(sheet.getByRole("button", { name: "Invitar a Juan Pérez" })).toBeHidden();
});

test("an invitation that was cancelled while it was open says so", async ({ page, context }) => {
  const [ana, beto] = await Promise.all([createPerson("Ana"), createPerson("Beto")]);
  await becomeFriends(ana, beto);
  const id = await newPlan(ana, { name: "Cena" });
  await invitePerson(ana, id, beto);
  await beto.enter(context);
  await page.goto("/planes");
  await page.getByRole("button", { name: /Ana te invitó a Cena/ }).click();
  const [invited] = await callDatabase(ana.client.rpc("people_to_invite", { plan_id: id }));
  await callDatabase(
    ana.client.rpc("cancel_person_invite", { plan_id: id, invite_id: invited?.invite_id ?? "" }),
  );
  await expect(region(page, "En espera")).toBeHidden();
  await sheetOf(page).getByRole("button", { name: "Unirme" }).click();
  await expect(sheetOf(page).getByText(/Esa invitación ya no está/)).toBeVisible();
  await sheetOf(page).getByRole("button", { name: "Cerrar" }).click();
  await expect(sheetOf(page)).toBeHidden();
});

test("ignoring a request closes the profile and tells nobody", async ({ page, context }) => {
  const [ana, beto] = await Promise.all([createPerson("Ana"), createPerson("Beto")]);
  await askFriend(beto, ana);
  await ana.enter(context);
  await page.goto("/amigos");
  await page.getByRole("button", { name: /^Beto/ }).click();
  await sheetOf(page).getByRole("button", { name: "Ignorar" }).click();
  await expect(sheetOf(page)).toBeHidden();
  await expect(region(page, "Solicitudes")).toBeHidden();

  await context.clearCookies();
  await beto.enter(context);
  await page.goto("/amigos");
  await expect(region(page, "Solicitudes que mandaste")).toContainText("Ana");
});

test("blocking somebody ends the friendship and what they send does not arrive", async ({
  page,
  context,
}) => {
  const [ana, beto] = await Promise.all([createPerson("Ana"), createPerson("Beto")]);
  await becomeFriends(ana, beto);
  await ana.enter(context);
  await page.goto("/amigos");
  await page.getByRole("button", { name: /Beto/ }).click();
  await sheetOf(page)
    .getByRole("button", { name: /^Bloquear/ })
    .click();
  const question = page.getByRole("alertdialog", { name: "¿Bloquear a Beto?" });
  await question.getByRole("button", { name: "Bloquear" }).click();
  await expect(region(page, "Personas que bloqueaste")).toContainText("Beto");
  await expect(page.getByText("Aquí van tus amigos")).toBeVisible();

  // To him her link just does not work.
  await askFriend(beto, ana);
  await page.reload();
  await expect(region(page, "Personas que bloqueaste")).toBeVisible();
  await expect(region(page, "Solicitudes")).toBeHidden();

  await button(page, "Desbloquear a Beto").click();
  await expect(region(page, "Personas que bloqueaste")).toBeHidden();
  await askFriend(beto, ana);
  await expect(region(page, "Solicitudes")).toContainText("Beto");
});

test("the circles of a Plan open the profile of each person", async ({ page, context }) => {
  const [ana, luis] = await Promise.all([createPerson("Ana"), createPerson("Luis")]);
  const id = await newPlan(ana, { name: "Depa", emoji: "🏠" });
  await joinPlan(ana, luis, id);
  for (const name of ["Tío Juan", "Sofía", "Beto", "Dani", "Eva"]) {
    await callDatabase(ana.client.rpc("add_pending_member", { plan_id: id, name }));
  }
  await luis.enter(context);
  await page.goto(`/planes/${id}`);
  const circles = page.getByRole("list", { name: "Miembros del Plan" });
  await circles.getByRole("button", { name: /^Ana/ }).click();
  await expect(sheetOf(page).getByRole("link", { name: /Depa/ })).toBeVisible();
  await sheetOf(page).getByRole("button", { name: "Agregar a mis amigos" }).click();
  await expect(sheetOf(page).getByRole("button", { name: "Cancelar solicitud" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(circles.getByRole("button", { name: /^Ana/ })).toBeFocused();

  // One's own is only a picture, and somebody without an account has no profile.
  await expect(circles.getByRole("img", { name: "Luis" })).toBeVisible();
  await expect(circles.getByRole("button", { name: /^Luis/ })).toHaveCount(0);
  await circles.getByRole("button", { name: /^Tío Juan/ }).click();
  await expect(sheetOf(page).getByText(/sin cuenta, así que no tiene perfil/)).toBeVisible();
  await page.keyboard.press("Escape");

  // Those that did not fit show with a tap, and the focus goes on from there.
  await expect(circles.getByRole("listitem")).toHaveCount(6);
  await circles.getByRole("button", { name: "+2, ver a todos" }).click();
  await expect(circles.getByRole("listitem")).toHaveCount(7);
  await expect(circles.getByRole("button", { name: /^Dani/ })).toBeFocused();
});

test("many suggestions scroll in their own list, with one's link still near", async ({
  page,
  context,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const [ana, ...others] = await Promise.all(
    ["Ana", "Luis", "Sofía", "Beto", "Dani", "Eva", "Gael", "Hugo", "Inés", "Juan"].map((name) =>
      createPerson(name),
    ),
  );
  if (!ana) return;
  const id = await newPlan(ana, { name: "Boda" });
  for (const person of others) await joinPlan(ana, person, id);

  await ana.enter(context);
  await page.goto("/amigos");
  await button(page, "Agregar amigos").click();
  const people = sheetOf(page).getByRole("region", { name: "Personas de tus Planes" });
  const qr = sheetOf(page).getByRole("img", { name: "Código QR de tu link" });
  await expect(people.getByRole("listitem")).toHaveCount(4);
  await expect(qr).toBeVisible();
  const before = (await qr.boundingBox())?.y ?? 0;

  await people.getByRole("button", { name: "Ver a las 9 personas" }).click();
  await expect(people.getByRole("listitem")).toHaveCount(9);
  // The list grows half a row, not five.
  expect(((await qr.boundingBox())?.y ?? Infinity) - before).toBeLessThan(60);
  await page.screenshot({ path: test.info().outputPath("many.png") });
  const last = people.getByRole("listitem").last();
  await expect(last).not.toBeInViewport();
  await last.getByRole("button").focus();
  await expect(last).toBeInViewport({ ratio: 0.9 });
  const { violations } = await new AxeBuilder({ page }).include("dialog[open]").analyze();
  expect(violations).toEqual([]);

  await people.getByRole("button", { name: "Ver menos" }).click();
  await expect(people.getByRole("listitem")).toHaveCount(4);
});

test("adding friends suggests who shares a Plan, also after leaving it", async ({
  page,
  context,
}) => {
  const [ana, luis, sofia, beto] = await Promise.all(
    ["Ana", "Luis", "Sofía", "Beto"].map((name) => createPerson(name)),
  );
  if (!ana || !luis || !sofia || !beto) return;
  const depa = await newPlan(ana, { name: "Depa", emoji: "🏠" });
  const trip = await newPlan(ana, { name: "Playa" });
  await joinPlan(ana, luis, depa);
  await joinPlan(ana, luis, trip);
  await joinPlan(ana, sofia, trip);
  await joinPlan(ana, beto, trip);
  await callDatabase(beto.client.rpc("leave_plan", { plan_id: trip }));
  await becomeFriends(ana, sofia);

  await ana.enter(context);
  await page.goto("/amigos");
  await button(page, "Agregar").click();
  const people = sheetOf(page).getByRole("region", { name: "Personas de tus Planes" });
  await expect(people.getByRole("listitem")).toHaveCount(2);
  await expect(people.getByRole("listitem").first()).toContainText("Playa y 1 Plan más");
  await expect(people.getByRole("listitem").last()).toContainText("Beto");

  // The same button asks and takes it back, so the focus of the keyboard stays.
  await people.getByRole("button", { name: "Agregar a Luis" }).press("Enter");
  await expect(people.getByText("Solicitud enviada")).toBeVisible();
  const takeBack = people.getByRole("button", { name: "Cancelar la solicitud a Luis" });
  await expect(takeBack).toBeFocused();
  await takeBack.press("Enter");
  await expect(people.getByRole("button", { name: "Agregar a Luis" })).toBeVisible();

  // Who had already asked waits in Solicitudes instead.
  await askFriend(luis, ana);
  await expect(people.getByText("Luis")).toBeHidden();
  await people.getByRole("button", { name: "Agregar a Beto" }).click();
  await expect(people.getByText("Solicitud enviada")).toBeVisible();
  const { received } = await loadRequests(beto);
  expect(received).toEqual(["Ana"]);
});
