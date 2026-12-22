import path from "node:path";
import { expect, test } from "@playwright/test";
import sharp from "sharp";

// What a chat shows under a shared link: the first screen of the page, without its buttons.
// 1200 × 630 is the size that every app cuts to: https://developers.facebook.com/docs/sharing/webmasters/images

test.use({ viewport: { width: 1200, height: 630 }, colorScheme: "light" });

test("the picture for shared links", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await page.addStyleTag({
    content: `
      header nav, header a[href="/planes"] { display: none !important }
      main section:first-of-type :is(p, a) { display: none !important }
      header a { zoom: 1.6; margin-left: 1.25rem }
      h1 { padding: 0 0 2.5rem 2rem }
    `,
  });
  await expect(page.getByRole("img", { name: /Un Plan en la app/ }).first()).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  const png = await page.screenshot({ animations: "disabled" });
  await sharp(png)
    .png({ palette: true, colours: 256, effort: 10 })
    .toFile(path.join("src", "app", "opengraph-image.png"));
});
