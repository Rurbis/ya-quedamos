import { expect, test } from "@playwright/test";
import { createPerson } from "./accounts";

declare global {
  interface Window {
    themeAtBodyStart?: string | null;
    paintedCanvases?: string[];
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

test("a theme picked in the selector survives a reload without a flash of the other one", async ({
  page,
  context,
}) => {
  await (await createPerson()).enter(context);
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/ajustes");
  const themes = page.getByRole("group", { name: "Tema" });

  // The profile keeps it too, and decides when the page opens again: wait until it is there.
  const saved = page.waitForResponse(
    (response) =>
      response.url().includes("/rest/v1/profiles") && response.request().method() === "PATCH",
  );
  await themes.getByText("Oscuro").click();
  await expect(page.locator("body")).toHaveCSS("background-color", DARK_CANVAS);
  expect((await saved).ok()).toBe(true);

  // Every background the page paints from the first frame on, sampled once per frame.
  await page.addInitScript(() => {
    window.paintedCanvases = [];
    const sample = () => {
      if (document.body) {
        window.paintedCanvases?.push(getComputedStyle(document.body).backgroundColor);
      }
      requestAnimationFrame(sample);
    };
    requestAnimationFrame(sample);
  });
  await page.reload();
  await expect(themes.getByRole("radio", { name: "Oscuro" })).toBeChecked();
  await page.waitForFunction(() => (window.paintedCanvases?.length ?? 0) > 10);
  expect(new Set(await page.evaluate(() => window.paintedCanvases))).toEqual(
    new Set([DARK_CANVAS]),
  );

  // "Automático" forgets the choice and follows the device again.
  await themes.getByText("Automático").click();
  await expect(page.locator("body")).toHaveCSS("background-color", LIGHT_CANVAS);
  await expect(page.locator("html")).not.toHaveAttribute("data-theme");
});
