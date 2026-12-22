import { test as base, type Page } from "@playwright/test";
import { expect, SCREENS, test, watchPolicy } from "./helpers";

/** The policy that the page itself carries, or null. */
const listOf = (page: Page) =>
  page.evaluate(() =>
    document.head
      .querySelector('meta[http-equiv="Content-Security-Policy"]')
      ?.getAttribute("content"),
  );

for (const path of SCREENS) {
  test(`${path} runs only its own scripts, and all of them`, async ({ page, openScreen }) => {
    const errors: string[] = [];
    page.on("pageerror", ({ message }) => errors.push(message));
    await openScreen(path);

    const list = await listOf(page);
    expect(list).toMatch(/^script-src 'self' https:\/\/challenges\.cloudflare\.com 'sha256-/);
    expect(list).not.toContain("unsafe");
    expect(errors).toEqual([]);
    // What the browser refused of ours is checked by the fixture `nothingBlocked`.
  });
}

base("a script that somebody slips into a page does not run", async ({ context, page }) => {
  const blocked = await watchPolicy(context);
  await page.goto("/entrar");
  const ran = await page.evaluate(async () => {
    const seen = window as unknown as { stolen?: string };
    const inline = document.createElement("script");
    inline.textContent = "window.stolen = 'inline'";
    document.body.append(inline);

    const holder = document.createElement("div");
    holder.innerHTML = `<img src="data:," onerror="window.stolen = 'attribute'">`;
    document.body.append(holder);

    const file = document.createElement("script");
    file.src = "https://example.com/steal.js";
    const refused = new Promise((resolve) => file.addEventListener("error", resolve));
    document.body.append(file);
    await refused;
    return seen.stolen ?? null;
  });

  expect(ran).toBeNull();
  // The file is refused twice, by the policy of the page and by the one of the header.
  await expect
    .poll(() => [...new Set(blocked)].toSorted())
    .toEqual([
      "script-src-attr inline",
      "script-src-elem https://example.com/steal.js",
      "script-src-elem inline",
    ]);
});

base("every page says what the browser may do", async ({ request }) => {
  for (const path of ["/", "/entrar", "/planes", "/una-que-no-existe"]) {
    const headers = (await request.get(path)).headers();
    const policy = headers["content-security-policy"] ?? "";
    for (const rule of [
      "default-src 'self'",
      "object-src 'none'",
      "base-uri 'self'",
      "frame-ancestors 'none'",
    ]) {
      expect(policy, path).toContain(rule);
    }
    expect(policy, path).not.toContain("unsafe-eval");
    expect(headers["x-content-type-options"], path).toBe("nosniff");
    expect(headers["strict-transport-security"], path).toContain("max-age=63072000");
  }
});
