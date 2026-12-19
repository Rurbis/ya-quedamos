import { test as base, expect, type Page } from "@playwright/test";
import { SPLASH_STORAGE_KEY } from "../src/lib/splash/splash";
import { createPerson, type Device } from "./accounts";

/** Who has to be signed in to see each screen of the app. */
const SCREEN_VIEWERS = {
  "/": "visitor",
  "/entrar": "visitor",
  "/entrar/listo?error=access_denied": "visitor",
  "/contrasena": "visitor",
  "/bienvenida": "newcomer",
  "/planes": "member",
  "/notificaciones": "member",
  "/ajustes": "member",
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
  openScreen: async ({ page, context, member, newcomer }, provide) => {
    await provide(async (path) => {
      const viewer = SCREEN_VIEWERS[path];
      await context.clearCookies();
      if (viewer === "member") await member.enter(context);
      if (viewer === "newcomer") await newcomer.enter(context);
      await page.goto(path);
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
