import { expect, test } from "@playwright/test";

test("home page shows the app name and the in-progress notice", async ({ page }) => {
  await page.goto("/");

  await expect(page).toHaveTitle("Ya Quedamos");
  await expect(page.getByRole("heading", { level: 1, name: "Ya Quedamos" })).toBeVisible();
  await expect(page.getByText("En construcción.")).toBeVisible();
});

test("home page is served in Mexican Spanish", async ({ page }) => {
  await page.goto("/");

  await expect(page.locator("html")).toHaveAttribute("lang", "es-MX");
});
