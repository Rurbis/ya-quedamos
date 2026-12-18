import type { Page } from "@playwright/test";
import { SPLASH_STORAGE_KEY } from "../src/lib/splash/splash";

/** Behaves as if the app had already been opened in this session, so no entrance covers the screen. */
export async function skipEntrance(page: Page) {
  await page.addInitScript((key) => sessionStorage.setItem(key, "1"), SPLASH_STORAGE_KEY);
}
