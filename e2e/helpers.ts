import { test as base, expect, type Page } from "@playwright/test";
import { SPLASH_STORAGE_KEY } from "../src/lib/splash/splash";
import { createPerson, type Device } from "./accounts";
import { callDatabase, newPlan } from "./plans";

/** Who has to be signed in to see each screen of the app. */
const SCREEN_VIEWERS = {
  "/": "visitor",
  "/entrar": "visitor",
  "/entrar/listo?error=access_denied": "visitor",
  "/contrasena": "visitor",
  "/bienvenida": "newcomer",
  "/planes": "member",
  "/planes/nuevo": "member",
  // [plan] is the sample Plan of the member (see samplePlan).
  "/planes/[plan]": "member",
  "/planes/[plan]/ajustes": "member",
  "/notificaciones": "member",
  "/ajustes": "member",
  "/una-que-no-existe": "visitor",
  "/diseno": "visitor",
  "/diseno/planes": "visitor",
  "/diseno/plan": "visitor",
} as const;

export type Screen = keyof typeof SCREEN_VIEWERS;

export const SCREENS = Object.keys(SCREEN_VIEWERS) as Screen[];

type TestFixtures = {
  /** Opens a screen as somebody who can see it and waits until it is ready to use. */
  openScreen: (path: Screen) => Promise<void>;
};

type WorkerFixtures = {
  /** Shared by the tests of a worker: do not change them. Those that do use createPerson(). */
  member: Device;
  newcomer: Device;
  /** Id of the member's Plan with the latest news. They have another one open and one archived. */
  samplePlan: string;
};

export const test = base.extend<TestFixtures, WorkerFixtures>({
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
  samplePlan: [
    async ({ member }, provide) => {
      const old = await newPlan(member, { name: "Cena de Dani", emoji: "🌮" });
      await callDatabase(member.client.rpc("archive_plan", { plan_id: old }));
      await newPlan(member, { name: "Depa", emoji: "🏠" });
      const id = await newPlan(member, { name: "Viaje a la playa de Puerto Escondido" });
      for (const name of ["Luis Pérez", "Sofía", "María Fernanda Villaseñor Ruiz"]) {
        await callDatabase(member.client.rpc("add_pending_member", { plan_id: id, name }));
      }
      await provide(id);
    },
    { scope: "worker" },
  ],
  openScreen: async ({ page, context, member, newcomer, samplePlan }, provide) => {
    await provide(async (path) => {
      const viewer = SCREEN_VIEWERS[path];
      await context.clearCookies();
      if (viewer === "member") await member.enter(context);
      if (viewer === "newcomer") await newcomer.enter(context);
      await page.goto(path.replace("[plan]", samplePlan));
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      // The forms to sign in turn their buttons on once the page reacts to the person.
      await expect(page.locator("form button:disabled")).toHaveCount(0);
    });
  },
});

export { expect };

/** Behaves as if the app had already been opened in this session, so no entrance covers the screen. */
export async function skipEntrance(page: Page) {
  await page.addInitScript((key) => sessionStorage.setItem(key, "1"), SPLASH_STORAGE_KEY);
}
