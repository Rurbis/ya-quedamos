import { expect, test } from "@playwright/test";

declare global {
  interface Window {
    themeAtBodyStart?: string | null;
  }
}

const LIGHT_CANVAS = "rgb(236, 225, 245)";
const DARK_CANVAS = "rgb(21, 10, 36)";

test("follows the device theme when there is no manual choice", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/");

  await expect(page.locator("html")).not.toHaveAttribute("data-theme");
  await expect(page.locator("body")).toHaveCSS("background-color", DARK_CANVAS);

  await page.emulateMedia({ colorScheme: "light" });
  await expect(page.locator("body")).toHaveCSS("background-color", LIGHT_CANVAS);
});

test("applies a saved manual theme before the first paint", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.addInitScript(() => {
    localStorage.setItem("yq-theme", "light");
    // Record the theme at the moment <body> is created, before anything can be painted.
    new MutationObserver((_, observer) => {
      if (document.body) {
        window.themeAtBodyStart = document.documentElement.getAttribute("data-theme");
        observer.disconnect();
      }
    }).observe(document, { childList: true, subtree: true });
  });

  await page.goto("/");

  expect(await page.evaluate(() => window.themeAtBodyStart)).toBe("light");
  await expect(page.locator("body")).toHaveCSS("background-color", LIGHT_CANVAS);
});
