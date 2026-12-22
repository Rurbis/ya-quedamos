import { expect, test } from "@playwright/test";

test("the home page says what the app is and how to start", async ({ page }) => {
  await page.goto("/");

  await expect(page).toHaveTitle(/Ya Quedamos/);
  await expect(
    page.getByRole("heading", { level: 1, name: "Cuentas claras, amistades largas" }),
  ).toBeVisible();
  await expect(page.getByRole("link", { name: "Crear mi primer Plan" })).toBeVisible();
});

test("home page is served in Mexican Spanish", async ({ page }) => {
  await page.goto("/");

  await expect(page.locator("html")).toHaveAttribute("lang", "es-MX");
});
