import { createPerson } from "./accounts";
import { expect, skipEntrance, test } from "./helpers";

// SPEC-landing §8. The accessibility of these pages is checked in accessibility.spec.ts.

const PUBLIC_PAGES = ["/", "/privacidad", "/terminos"] as const;

test.describe("the ticket of the trip", () => {
  test("is settled payment by payment, and says so", async ({ page }) => {
    await page.goto("/");
    const slip = page.getByRole("region", { name: "El ticket de Viaje a la playa" });
    await expect(slip.getByText("Faltan 3 pagos")).toBeVisible();

    await slip.getByRole("button", { name: "Ya pagó Diego" }).click();
    await expect(slip.getByText("Faltan 2 pagos")).toBeVisible();
    await slip.getByRole("button", { name: "Ya pagó Sofía" }).click();
    await expect(slip.getByText("Falta 1 pago")).toBeVisible();
    await slip.getByRole("button", { name: "Ya pagó Luis" }).click();

    await expect(slip.getByText("¡Ya quedaron!")).toBeVisible();
    await expect(slip.getByText("Nadie le debe nada a nadie.")).toBeVisible();
  });

  test("works with the keyboard and can be undone", async ({ page }) => {
    await page.goto("/");
    const slip = page.getByRole("region", { name: "El ticket de Viaje a la playa" });
    const diego = slip.getByRole("button", { name: "Ya pagó Diego" });
    await diego.focus();
    await page.keyboard.press("Space");
    await expect(diego).toHaveAttribute("aria-pressed", "true");
    await expect(slip.getByText("Faltan 2 pagos")).toBeVisible();
    await page.keyboard.press("Enter");
    await expect(diego).toHaveAttribute("aria-pressed", "false");
    await expect(slip.getByText("Faltan 3 pagos")).toBeVisible();
  });
});

test("each kind of group shows its own Plan", async ({ page }) => {
  await page.goto("/");
  const section = page.getByRole("region", { name: "Para el viaje y para la renta" });
  const roomies = section.getByRole("heading", { name: "La renta se anota sola" });
  await expect(roomies).toBeHidden();
  await section.getByText("Roomies", { exact: true }).click();
  await expect(roomies).toBeVisible();
  await expect(section.getByRole("heading", { level: 3 })).toHaveCount(1);
});

test("the name written at the end is waiting in the new Plan", async ({ page, context }) => {
  const person = await createPerson();
  await person.enter(context);
  await skipEntrance(page);
  await page.goto("/");
  await page.getByLabel("Nombre del Plan").fill("Posada de la oficina");
  await page.getByRole("button", { name: "Crear mi primer Plan" }).click();

  await expect(page).toHaveURL("/planes/nuevo");
  await expect(page.getByLabel("Nombre del Plan")).toHaveValue("Posada de la oficina");
});

test("somebody new goes through sign-in and never writes the name in an address", async ({
  page,
}) => {
  await skipEntrance(page);
  await page.goto("/");
  await page.getByLabel("Nombre del Plan").fill("Depa de Ana");
  await page.getByRole("button", { name: "Crear mi primer Plan" }).click();

  await expect(page.getByRole("heading", { name: "Crea tu cuenta" })).toBeVisible();
  expect(page.url()).not.toContain("Depa");
});

test("without JavaScript everything can be read and the form still leads on", async ({
  browser,
  baseURL,
}) => {
  const context = await browser.newContext({ javaScriptEnabled: false, baseURL });
  const page = await context.newPage();
  await page.goto("/");

  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByText("Diego le paga a Ana")).toBeVisible();
  // Buttons that need the script are not offered.
  await expect(page.getByRole("button", { name: "Ya pagó Diego" })).toBeHidden();
  await page.getByRole("button", { name: "Crear mi primer Plan" }).click();
  await expect(page).toHaveURL(/\/planes\/nuevo/);
  await context.close();
});

test("titles take two lines or fewer", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const width of [360, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");
    const tall = await page.locator("h1:visible, h2:visible").evaluateAll((titles) =>
      titles
        .filter((title) => {
          // The text itself: the box of a title can be as tall as what is next to it.
          const text = document.createRange();
          text.selectNodeContents(title);
          const lineHeight = parseFloat(getComputedStyle(title).lineHeight);
          return text.getBoundingClientRect().height > lineHeight * 2.5;
        })
        .map((title) => title.textContent),
    );
    expect(tall, `at ${width}px`).toEqual([]);
  }
});

test("the header fits in one line on every phone", async ({ page }) => {
  for (const width of [320, 344, 360, 375, 390, 430]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/");
    const header = page.getByRole("banner");
    const boxes = await Promise.all(
      [
        header.getByRole("link", { name: "Ya Quedamos" }),
        header.getByRole("link", { name: "Entrar" }),
        header.getByRole("link", { name: "Crear cuenta" }),
      ].map((link) => link.boundingBox()),
    );
    const [home, enter, create] = boxes;
    if (!home || !enter || !create) throw new Error("Something is missing in the header");
    expect(home.height, `${width}`).toBeLessThan(48);
    expect(enter.x - (home.x + home.width), `${width}`).toBeGreaterThanOrEqual(0);
    expect(create.x - (enter.x + enter.width), `${width}`).toBeGreaterThanOrEqual(0);
    expect(create.x + create.width, `${width}`).toBeLessThanOrEqual(width);
    expect(Math.abs(create.y - enter.y), `${width}`).toBeLessThan(8);
  }
});

test("the video can be paused, and waits when somebody asked for less motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const play = page.getByRole("button", { name: "Ver el video" });
  await play.scrollIntoViewIfNeeded();
  await expect(play).toBeVisible();
  expect(await page.locator("video").getAttribute("src")).toBeNull();
});

test.describe("the public pages", () => {
  for (const path of PUBLIC_PAGES) {
    test(`${path} leads to the privacy notice, the terms and the app`, async ({ page }) => {
      await page.goto(path);
      const footer = page.getByRole("contentinfo");
      await expect(footer.getByRole("link", { name: "Aviso de privacidad" })).toHaveAttribute(
        "href",
        "/privacidad",
      );
      await expect(footer.getByRole("link", { name: "Términos" })).toHaveAttribute(
        "href",
        "/terminos",
      );
      const header = page.getByRole("banner");
      await expect(header.getByRole("link", { name: "Entrar" })).toHaveAttribute("href", "/planes");
      await expect(header.getByRole("link", { name: "Crear cuenta" })).toHaveAttribute(
        "href",
        "/crear-cuenta",
      );
    });
  }

  test("the privacy notice has what the law asks for", async ({ page }) => {
    await page.goto("/privacidad");
    // LFPDPPP, art. 15: who answers, which data, what for, how to limit it, ARCO rights and changes.
    for (const clause of [
      "Quién responde por tus datos",
      "Qué datos guardamos",
      "Para qué los usamos",
      "Quién nos ayuda a procesarlos",
      "Tus derechos y cómo ejercerlos",
      "Cambios a este aviso",
    ]) {
      await expect(page.getByRole("heading", { name: clause })).toBeVisible();
    }
  });

  test("a section of the page can be opened from another page", async ({ page }) => {
    await page.goto("/terminos");
    await page.goto("/#preguntas");
    await expect(page.getByRole("heading", { name: "Antes de empezar" })).toBeInViewport();
  });
});

test.describe("before giving a piece of data", () => {
  test("signing in shows who answers for it, and where to read more", async ({ page }) => {
    await skipEntrance(page);
    await page.goto("/entrar");
    await expect(page.getByText(/quien opera la app, usa tu correo/)).toBeVisible();
    for (const [name, path] of [
      [/Aviso de privacidad/, "/privacidad"],
      [/Términos/, "/terminos"],
    ] as const) {
      const link = page.getByRole("link", { name });
      await expect(link).toHaveAttribute("href", path);
      // In another tab, so what was written in the form is not lost.
      await expect(link).toHaveAttribute("target", "_blank");
    }
  });

  test("somebody new reads what they accept above the button", async ({ openScreen, page }) => {
    await openScreen("/bienvenida");
    await expect(page.getByText(/confirmas que tienes 18 años o más/)).toBeVisible();
    await expect(page.getByText(/das tu consentimiento para guardar tus gastos/)).toBeVisible();
  });

  test("Ajustes leads to both pages", async ({ openScreen, page }) => {
    await openScreen("/ajustes");
    await page.getByRole("link", { name: /Aviso de privacidad/ }).click();
    await expect(
      page.getByRole("heading", { level: 1, name: "Aviso de privacidad" }),
    ).toBeVisible();
  });
});

test.describe("installing the app", () => {
  test("the manifest has what a phone asks for, and its files exist", async ({ page, request }) => {
    await page.goto("/");
    const href = await page.locator('link[rel="manifest"]').getAttribute("href");
    const manifest = (await (await request.get(href ?? "")).json()) as {
      name: string;
      start_url: string;
      display: string;
      icons: { src: string; sizes: string; purpose: string }[];
      screenshots: { src: string }[];
    };
    expect(manifest).toMatchObject({
      name: "Ya Quedamos",
      start_url: "/planes",
      display: "standalone",
    });
    expect(manifest.icons.map(({ sizes, purpose }) => `${sizes} ${purpose}`)).toEqual([
      "192x192 any",
      "512x512 any",
      "512x512 maskable",
    ]);
    const apple = await page.locator('link[rel="apple-touch-icon"]').getAttribute("href");
    const files = [...manifest.icons, ...manifest.screenshots].map(({ src }) => src);
    for (const file of [...files, apple ?? ""]) {
      expect((await request.get(file)).ok(), file).toBe(true);
    }
  });

  test("the button opens the dialog that the browser offers, once", async ({ page }) => {
    // An iPhone never offers it: here it is treated like the rest.
    await page.addInitScript(() => {
      Object.defineProperty(navigator, "userAgent", { value: "Android Chrome" });
    });
    await page.goto("/");
    await expect(page.getByRole("button", { name: "Instalar la app" })).toHaveCount(0);
    await page.evaluate(() => {
      const offer = Object.assign(new Event("beforeinstallprompt", { cancelable: true }), {
        prompt: () => {
          document.body.dataset["installs"] = String(
            Number(document.body.dataset["installs"] ?? 0) + 1,
          );
          return Promise.resolve();
        },
        userChoice: Promise.resolve({ outcome: "accepted" }),
      });
      window.dispatchEvent(offer);
    });
    await page.getByRole("button", { name: "Instalar la app" }).click();
    await expect(page.getByRole("button", { name: "Instalar la app" })).toHaveCount(0);
    await expect(page.locator("body")).toHaveAttribute("data-installs", "1");
  });

  test("on an iPhone it explains the steps, here and in Ajustes", async ({
    page,
    openScreen,
  }, info) => {
    test.skip(info.project.name !== "iphone", "Only Apple's browsers need the steps");
    await skipEntrance(page);
    for (const path of ["/", "/ajustes"] as const) {
      await openScreen(path);
      await page.getByRole("button", { name: /Instalar la app/ }).click();
      const steps = page.getByRole("dialog", { name: "Instala la app" });
      await expect(steps.getByText("Elige «Agregar a Inicio»")).toBeVisible();
      await steps.getByRole("button", { name: "Entendido" }).click();
      await expect(steps).toBeHidden();
    }
  });
});

test.describe("search engines and shared links", () => {
  test("only the public pages may be in search results", async ({ page, request }) => {
    for (const path of PUBLIC_PAGES) {
      await page.goto(path);
      await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", "index, follow");
      const canonical = await page.locator('link[rel="canonical"]').getAttribute("href");
      expect(new URL(canonical ?? "").pathname).toBe(path);
    }
    for (const path of [
      "/entrar",
      "/crear-cuenta",
      "/planes",
      "/unirse",
      "/amigo",
      "/amigos",
      "/diseno",
      "/admin",
      "/no-existe",
    ]) {
      const html = await (await request.get(path)).text();
      expect(html, path).toMatch(/<meta name="robots" content="noindex/);
    }
    const sitemap = await (await request.get("/sitemap.xml")).text();
    expect(sitemap.match(/<loc>/g)).toHaveLength(PUBLIC_PAGES.length);
    expect(await (await request.get("/robots.txt")).text()).toContain("/sitemap.xml");
  });

  for (const path of ["/", "/unirse/abc", "/amigo/abc"]) {
    test(`sharing ${path} shows a title, a text and a picture`, async ({ request }) => {
      const html = await (await request.get(path)).text();
      expect(html).toMatch(/<meta property="og:title" content="[^"]*Ya Quedamos/);
      expect(html).toMatch(/<meta property="og:description" content="[^"]{40,}"/);
      const image = /<meta property="og:image" content="([^"]+)"/.exec(html)?.[1];
      const answer = await request.get(new URL(image ?? "").pathname);
      expect(answer.headers()["content-type"]).toBe("image/png");
    });
  }
});
