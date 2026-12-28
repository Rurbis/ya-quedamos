import { test as base, expect, type BrowserContext, type Page } from "@playwright/test";
import { SPLASH_STORAGE_KEY } from "../src/lib/splash/splash";
import { createPerson, type Device } from "./accounts";
import { makeAuthor } from "./database";
import { askFriend, becomeFriends, friendCode, invitePerson } from "./friends";
import {
  callDatabase,
  daysAgo,
  joinPlan,
  newExpense,
  newInvite,
  newPlan,
  newSettledPlan,
  newSettlement,
  trashPlan,
} from "./plans";

/** Who has to be signed in to see each screen of the app. */
const SCREEN_VIEWERS = {
  "/": "visitor",
  "/privacidad": "visitor",
  "/terminos": "visitor",
  "/entrar": "visitor",
  "/crear-cuenta": "visitor",
  "/entrar/listo?error=access_denied": "visitor",
  "/contrasena": "visitor",
  "/bienvenida": "newcomer",
  "/planes": "member",
  "/planes?ver=ya-quedaron": "member",
  "/planes?ver=archivados": "member",
  "/planes?ver=papelera": "member",
  "/planes/nuevo": "member",
  // [plan] is the sample Plan of the member (see samplePlan).
  "/planes/[plan]": "member",
  "/planes/[plan]?ver=saldos": "member",
  "/planes/[plan]/actividad": "member",
  "/planes/[plan]/graficas": "member",
  "/planes/[plan]/ajustes": "member",
  // Two Plans that are just starting, each with its hint (see startingPlans).
  "/planes/[alone]": "member",
  "/planes/[together]": "member",
  // [invite] is a link to a Plan of somebody else (see sampleInvite).
  "/unirse/[invite]": "member",
  "/unirse/cortado": "member",
  // [friend] is the link of somebody who is not a friend yet (see sampleFriends).
  "/amigo/[friend]": "member",
  "/amigo/cortado": "member",
  "/amigos": "member",
  "/notificaciones": "member",
  "/ajustes": "member",
  "/admin": "author",
  "/una-que-no-existe": "visitor",
  "/diseno": "visitor",
  "/diseno/planes": "visitor",
  "/diseno/plan": "visitor",
} as const;

export type Screen = keyof typeof SCREEN_VIEWERS;

export const SCREENS = Object.keys(SCREEN_VIEWERS) as Screen[];

type TestFixtures = {
  /** Every test fails if the browser refuses something of ours (ADR-0004). It turns itself on. */
  nothingBlocked: void;
  /** Opens a screen as somebody who can see it and waits until it is ready to use. */
  openScreen: (path: Screen) => Promise<void>;
};

type WorkerFixtures = {
  /** Shared by the tests of a worker: do not change them. Those that do use createPerson(). */
  member: Device;
  newcomer: Device;
  /** The author of the app, who sees the panel of the platform. */
  author: Device;
  /** Two Plans of the member without expenses: one where they are alone and one with somebody else. */
  startingPlans: { alone: string; together: string };
  /** Id of the member's Plan with the latest news. They have three more open, one settled, one archived and two in the trash. */
  samplePlan: string;
  /**
   * What the link of somebody the member does not know carries. The member has two friends, one of them
   * invited to their sample Plan; one request to answer, one sent, one person blocked and one
   * invitation to a Plan.
   */
  sampleFriends: string;
  /** Token of a link that the member has not used. They wait to be let into another Plan. */
  sampleInvite: string;
};

export const test = base.extend<TestFixtures, WorkerFixtures>({
  nothingBlocked: [
    async ({ context }, provide) => {
      const blocked = await watchPolicy(context);
      await provide();
      expect(blocked, "what the browser refused").toEqual([]);
    },
    { auto: true },
  ],
  member: [
    async ({}, provide) => {
      await provide(await createPerson());
    },
    { scope: "worker" },
  ],
  newcomer: [
    async ({}, provide) => {
      await provide(await createPerson(null));
    },
    { scope: "worker" },
  ],
  author: [
    async ({}, provide) => {
      const author = await createPerson("Autora");
      makeAuthor(author);
      await provide(author);
    },
    { scope: "worker" },
  ],
  samplePlan: [
    // The starting ones come first, so that this one has the latest news.
    async ({ member, startingPlans }, provide) => {
      expect(startingPlans.alone).toBeTruthy();
      const old = await newPlan(member, { name: "Cena de Dani", emoji: "🌮" });
      await callDatabase(member.client.rpc("archive_plan", { plan_id: old }));
      await trashPlan(member, await newPlan(member, { name: "Plan repetido" }));
      await newSettledPlan(member, { name: "Regalo para los abuelos", emoji: "🎁" });
      const host = await createPerson("Rodrigo");
      const theirs = await newPlan(host, { name: "Posada de la oficina", emoji: "🎉" });
      await joinPlan(host, member, theirs);
      await trashPlan(host, theirs);
      await newPlan(member, { name: "Depa", emoji: "🏠" });
      const id = await newPlan(member, { name: "Viaje a la playa de Puerto Escondido" });
      for (const name of ["Luis Pérez", "Sofía"]) {
        await callDatabase(member.client.rpc("add_pending_member", { plan_id: id, name }));
      }
      const friend = await createPerson("María Fernanda Villaseñor Ruiz");
      await joinPlan(member, friend, id);
      await newExpense(member, id, {
        description: "Cabaña frente al mar, dos noches",
        amountMinor: 1_234_567,
        category: "lodging",
        spentOn: daysAgo(3),
        paidBy: { 0: 1_000_000, 1: 234_567 },
        method: "percent",
        split: [4_000, 2_500, 2_500, 1_000],
        notes: "El depósito lo regresan el domingo.",
      });
      await newExpense(member, id, {
        description: "Gasolina",
        amountMinor: 85_000,
        category: "fuel",
        spentOn: daysAgo(1),
        paidBy: { 3: 85_000 },
        repeats: "monthly",
      });
      await newExpense(member, id, {
        description: "Súper",
        category: "groceries",
        split: [1, 0, 0, 0],
      });
      await newExpense(member, id, {
        description: "Tacos",
        amountMinor: 48_000,
        repeats: "weekly",
      });
      // One recurring expense goes on, the other one is paused.
      const [fuel] = await callDatabase(
        member.client.from("recurring_expenses").select("id").eq("description", "Gasolina"),
      );
      await callDatabase(
        member.client.rpc("pause_recurring_expense", { plan_id: id, recurring_id: fuel?.id ?? "" }),
      );
      const wrong = await newExpense(member, id, { description: "Tacos (repetido)" });
      await callDatabase(member.client.rpc("delete_expense", { plan_id: id, expense_id: wrong }));
      // One payment counts and the other waits for the member to say that it arrived.
      await newSettlement(member, id, { from: 1, to: 0, amountMinor: 50_000 });
      await newSettlement(friend, id, { from: 3, to: 0, amountMinor: 20_000 });
      const token = await newInvite(member, id);
      const { client } = await createPerson("Guadalupe Hernández de la Torre");
      await callDatabase(client.rpc("request_to_join", { token }));
      await provide(id);
    },
    { scope: "worker" },
  ],
  startingPlans: [
    async ({ member }, provide) => {
      const alone = await newPlan(member, { name: "Mudanza" });
      const together = await newPlan(member, { name: "Concierto" });
      await callDatabase(
        member.client.rpc("add_pending_member", { plan_id: together, name: "Luis Pérez" }),
      );
      await provide({ alone, together });
    },
    { scope: "worker" },
  ],
  sampleFriends: [
    async ({ member, samplePlan }, provide) => {
      const [friend, other, asks, asked, gone, stranger] = await Promise.all(
        [
          "Emiliano Fernández de la Garza",
          "Renata",
          "Regina Montes de Oca",
          "Matías",
          "Bruno",
          "Valentina",
        ].map((name) => createPerson(name)),
      );
      if (!friend || !other || !asks || !asked || !gone || !stranger) return;
      await becomeFriends(member, friend);
      await becomeFriends(member, other);
      await askFriend(asks, member);
      await askFriend(member, asked);
      await becomeFriends(member, gone);
      await callDatabase(member.client.rpc("block_person", { person_id: gone.userId }));
      await invitePerson(member, samplePlan, friend);
      const theirs = await newPlan(friend, { name: "Fin de semana en Tepoztlán", emoji: "⛰️" });
      await invitePerson(friend, theirs, member);
      await provide(await friendCode(stranger));
    },
    { scope: "worker" },
  ],
  sampleInvite: [
    async ({ member }, provide) => {
      const friend = await createPerson("Ximena");
      const other = await newPlan(friend, { name: "Cumpleaños de Ximena", emoji: "🎂" });
      const token = await newInvite(friend, other);
      await callDatabase(member.client.rpc("request_to_join", { token }));
      await provide(
        await newInvite(friend, await newPlan(friend, { name: "Navidad en Valle de Bravo" })),
      );
    },
    { scope: "worker" },
  ],
  openScreen: async (
    {
      page,
      context,
      member,
      newcomer,
      author,
      samplePlan,
      startingPlans,
      sampleFriends,
      sampleInvite,
    },
    provide,
  ) => {
    await provide(async (path) => {
      const viewer = SCREEN_VIEWERS[path];
      await context.clearCookies();
      if (viewer === "member") await member.enter(context);
      if (viewer === "newcomer") await newcomer.enter(context);
      if (viewer === "author") await author.enter(context);
      await page.goto(
        path
          .replace("[plan]", samplePlan)
          .replace("[alone]", startingPlans.alone)
          .replace("[together]", startingPlans.together)
          .replace("[friend]", sampleFriends)
          .replace("[invite]", sampleInvite),
      );
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      // The forms to sign in turn their buttons on once the page reacts to the person.
      await expect(page.locator("form button:disabled")).toHaveCount(0);
      // What a member sees loads in the browser: check it once it is there, not its placeholders.
      if (viewer === "member" || viewer === "author") {
        await expect(page.getByRole("status").filter({ hasText: /^Cargando/ })).toHaveCount(0);
      }
    });
  },
});

export { expect };

/** What the Content-Security-Policy of the pages stops from now on, e.g. "script-src-elem inline". */
export async function watchPolicy(context: BrowserContext): Promise<string[]> {
  const blocked: string[] = [];
  await context.exposeFunction("reportBlocked", (what: string) => blocked.push(what));
  await context.addInitScript(() => {
    document.addEventListener("securitypolicyviolation", (event) => {
      const report = (window as unknown as { reportBlocked: (what: string) => void }).reportBlocked;
      report(`${event.effectiveDirective} ${event.blockedURI}`);
    });
  });
  return blocked;
}

/** Behaves as if the app had already been opened in this session, so no entrance covers the screen. */
export async function skipEntrance(page: Page) {
  await page.addInitScript((key) => sessionStorage.setItem(key, "1"), SPLASH_STORAGE_KEY);
}

/**
 * From the next page that opens, it is as if a new version were published right after: of the files of
 * the app, only those that this page brought are there. Whatever is opened later is the new version.
 */
export async function publishAfterOpening(page: Page) {
  let opened = 0;
  let firstPage = "";
  await page.route("**/planes/**", async (route) => {
    if (!route.request().isNavigationRequest()) return route.continue();
    opened += 1;
    // Only read here: Chromium does not let a page that a test serves reach the local database.
    if (opened === 1) firstPage = await (await route.fetch()).text();
    return route.continue();
  });
  await page.route("**/_next/static/chunks/**", (route) => {
    const { pathname } = new URL(route.request().url());
    return opened > 1 || firstPage.includes(pathname)
      ? route.continue()
      : route.fulfill({ status: 404 });
  });
  return { timesOpened: () => opened };
}
