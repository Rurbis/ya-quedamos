import type { Page } from "@playwright/test";
import { createPerson, newEmail, readCode, signInDevice } from "./accounts";
import { expect, skipEntrance, test } from "./helpers";

// SPEC-identity.md §8. Google itself, the real Turnstile and the real emails are tested by hand with
// docs/guia-de-pruebas.md.

const PASSWORD = "tacos de canasta";

test.beforeEach(async ({ page }) => {
  await skipEntrance(page);
});

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });

async function askForCode(page: Page, email: string) {
  await page.getByLabel("Correo").fill(email);
  await button(page, "Mandarme un código").click();
  await expect(page.getByRole("heading", { name: "Escribe el código" })).toBeVisible();
}

async function sayName(page: Page, name: string) {
  await expect(page.getByRole("heading", { name: "¿Cómo te dicen tus amigos?" })).toBeVisible();
  await page.getByLabel("Tu nombre o apodo").fill(name);
  await button(page, "Listo").click();
}

test.describe("signing in with a code", () => {
  test("a new person goes back to the screen they asked for", async ({ page }) => {
    const email = newEmail();
    await page.goto("/ajustes");
    await expect(page).toHaveURL(/\/entrar\?regreso=%2Fajustes$/);

    // Capitals and spaces do not make another account.
    await askForCode(page, ` ${email.toUpperCase()} `);
    await expect(page.getByText(/Puedes pedir otro código en 0:5\d/)).toBeVisible();

    const code = await readCode(email);
    const wrong = code === "123456" ? "654321" : "123456";
    await page.getByLabel("Código").fill(wrong);
    await expect(page.getByText("Ese código no es correcto o ya venció")).toBeVisible();

    await page.getByLabel("Código").fill(`${code.slice(0, 3)} ${code.slice(3)}`);
    await sayName(page, "  Ana   García ");

    await expect(page).toHaveURL(/\/ajustes$/);
    const profile = page.getByRole("region", { name: "Tu perfil" });
    await expect(profile).toContainText("Ana García");
    await expect(profile).toContainText(email);

    // The welcome is only for the first time, and nobody signed in needs to sign in.
    await page.goto("/bienvenida");
    await expect(page).toHaveURL(/\/planes$/);
    await page.goto("/entrar?regreso=%2Fajustes");
    await expect(page).toHaveURL(/\/ajustes$/);
  });

  test("another code replaces the first one after a minute", async ({ page }) => {
    const email = newEmail();
    await page.clock.install();
    await page.goto("/entrar");
    await askForCode(page, email);
    const sentAt = Date.now();
    const first = await readCode(email);
    await expect(button(page, "Mandar otro código")).toBeHidden();

    // The page's clock jumps a minute; the local server only asks for one real second between emails.
    await page.clock.fastForward(61_000);
    await expect.poll(() => Date.now() - sentAt).toBeGreaterThan(1500);
    await button(page, "Mandar otro código").click();
    await expect(page.getByText("Te mandamos otro código")).toBeVisible();
    const second = await readCode(email, 2);

    if (first !== second) {
      await page.getByLabel("Código").fill(first);
      await expect(page.getByText("Ese código no es correcto o ya venció")).toBeVisible();
    }
    await page.getByLabel("Código").fill(second);
    await expect(page).toHaveURL(/\/bienvenida$/);
  });

  test("explains what is missing and lets the person fix the email", async ({ page }) => {
    await page.goto("/entrar");
    await page.getByLabel("Correo").fill("ana@");
    await button(page, "Mandarme un código").click();
    await expect(page.getByText("Escribe tu correo completo")).toBeVisible();
    await expect(page.getByLabel("Correo")).toBeFocused();

    const typo = newEmail();
    await askForCode(page, typo);
    await page.getByLabel("Código").fill("12");
    await button(page, "Continuar").click();
    await expect(page.getByText("Faltan números: el código tiene seis.")).toBeVisible();

    await button(page, "Usar otro correo").click();
    await expect(page.getByLabel("Correo")).toHaveValue(typo);
  });

  test("keeps what was written while the page was still loading", async ({ page }) => {
    let load = () => {};
    const loaded = new Promise<void>((resolve) => (load = resolve));
    await page.route("**/_next/static/chunks/**", async (route) => {
      if (route.request().resourceType() === "script") await loaded;
      await route.continue();
    });
    const email = newEmail();
    for (const path of ["/entrar", "/contrasena"]) {
      await page.goto(path, { waitUntil: "commit" });
      await page.getByLabel("Correo").fill(email);
      if (path === "/entrar") await expect(button(page, "Mandarme un código")).toBeDisabled();
      load();
      await expect(button(page, "Mandarme un código")).toBeEnabled();
      await expect(page.getByLabel("Correo")).toHaveValue(email);
    }
    await button(page, "Mandarme un código").click();
    await expect(page.getByRole("heading", { name: "Escribe el código" })).toBeVisible();
  });

  test("a return to another site is ignored", async ({ page, context }) => {
    const ana = await createPerson();
    await ana.enter(context);
    for (const destination of [
      "https://malo.example/planes",
      "//malo.example",
      "/\\malo.example",
    ]) {
      await page.goto(`/entrar?regreso=${encodeURIComponent(destination)}`);
      await expect(page).toHaveURL("http://localhost:3000/planes");
    }
  });

  test("says when there is no internet or the bot check did not load", async ({
    page,
    context,
  }) => {
    await page.goto("/entrar");
    await page.getByLabel("Correo").fill(newEmail());
    await page.route("**/auth/v1/otp**", (route) => route.abort("internetdisconnected"));
    await button(page, "Mandarme un código").click();
    await expect(page.getByText("No hay conexión.")).toBeVisible();

    await context.route("https://challenges.cloudflare.com/**", (route) => route.abort());
    await page.reload();
    await page.getByLabel("Correo").fill(newEmail());
    await button(page, "Mandarme un código").click();
    await expect(page.getByText("No pudimos comprobar que no eres un robot.")).toBeVisible();
  });
});

test.describe("with a password", () => {
  test("creates it, signs in with it and recovers it, always with a code", async ({ page }) => {
    const email = newEmail();
    await page.goto("/entrar");
    await button(page, "Usar contraseña").click();
    await page.getByRole("link", { name: "Crea una nueva" }).click();
    await expect(page).toHaveURL(/\/contrasena$/);

    await askForCode(page, email);
    await page.getByLabel("Código").fill(await readCode(email));
    const field = page.getByLabel("Contraseña nueva");
    for (const [weak, problem] of [
      ["tacos", "Le faltan caracteres"],
      ["contraseña123", "Es de las primeras que alguien probaría"],
      [email, "Es de las primeras que alguien probaría"],
    ] as const) {
      await field.fill(weak);
      await button(page, "Guardar contraseña").click();
      await expect(page.getByText(problem)).toBeVisible();
    }
    await field.fill(PASSWORD);
    await button(page, "Mostrar contraseña").click();
    await expect(field).toHaveAttribute("type", "text");
    await button(page, "Guardar contraseña").click();
    await expect(page.getByText("Contraseña guardada")).toBeVisible();
    await sayName(page, "Ana");
    await expect(page).toHaveURL(/\/planes$/);

    await page.context().clearCookies();
    await page.goto("/entrar");
    await expect(button(page, "Usar contraseña")).toHaveAccessibleDescription("Último usado");
    await button(page, "Usar contraseña").click();
    await page.getByLabel("Correo").fill(email);
    await button(page, "Entrar").click();
    await expect(page.getByText("Escribe tu contraseña")).toBeVisible();
    const password = page.getByLabel("Contraseña", { exact: true });
    await password.fill("tacos de guisado");
    await button(page, "Entrar").click();
    await expect(page.getByText("El correo o la contraseña no coinciden")).toBeVisible();
    await password.fill(PASSWORD);
    await password.press("Enter");
    await expect(page).toHaveURL(/\/planes$/);

    // From Ajustes the email is already written, and using the same one again is explained.
    await page.goto("/ajustes");
    await page.getByRole("link", { name: /Contraseña/ }).click();
    await expect(page.getByLabel("Correo")).toHaveValue(email);
    await button(page, "Mandarme un código").click();
    await page.getByLabel("Código").fill(await readCode(email, 2));
    await field.fill(PASSWORD);
    await button(page, "Guardar contraseña").click();
    await expect(page.getByText("Esa ya es tu contraseña")).toBeVisible();
    await field.fill("enchiladas suizas");
    await button(page, "Guardar contraseña").click();
    await expect(page).toHaveURL(/\/ajustes$/);
  });

  test("changing it closes the sessions of the other devices", async ({ page, context }) => {
    const phone = await createPerson();
    const laptop = await signInDevice(phone.email, 1);
    expect(await laptop.isOpen()).toBe(true);

    await phone.enter(context);
    await page.goto("/contrasena");
    await expect(page.getByLabel("Correo")).toHaveValue(phone.email);
    await button(page, "Mandarme un código").click();
    await page.getByLabel("Código").fill(await readCode(phone.email, 3));
    await page.getByLabel("Contraseña nueva").fill(PASSWORD);
    await button(page, "Guardar contraseña").click();
    await expect(page).toHaveURL(/\/planes$/);

    expect(await laptop.isOpen()).toBe(false);
    await page.goto("/ajustes");
    await expect(page.getByRole("region", { name: "Tu perfil" })).toBeVisible();
  });

  test("nothing tells whether an email has an account", async ({ page }) => {
    const registered = (await createPerson()).email;
    const answers: string[][] = [];

    for (const email of [registered, newEmail()]) {
      const seen: string[] = [];
      const read = async () => {
        const text = await page.getByRole("main").innerText();
        seen.push(text.replaceAll(email, "<correo>").replace(/0:\d\d|1:00/, "<tiempo>"));
      };
      await page.goto("/entrar");
      await button(page, "Usar contraseña").click();
      await page.getByLabel("Correo").fill(email);
      await page.getByLabel("Contraseña", { exact: true }).fill(PASSWORD);
      await button(page, "Entrar").click();
      await expect(page.getByText("El correo o la contraseña no coinciden")).toBeVisible();
      await read();

      for (const path of ["/entrar", "/contrasena"]) {
        await page.goto(path);
        await askForCode(page, email);
        await read();
        await page.getByLabel("Código").fill("000000");
        await expect(page.getByText("Ese código no es correcto o ya venció")).toBeVisible();
        await read();
      }
      answers.push(seen);
    }
    expect(answers[0]).toEqual(answers[1]);
  });
});

test.describe("with Google", () => {
  const google = (page: Page) => button(page, "Continuar con Google");

  /** Stands in for Google: sends the person back with what it would add to the address. */
  async function googleAnswers(page: Page, answer: string) {
    await page.route("**/auth/v1/authorize?**", (route) => {
      const asked = new URL(route.request().url()).searchParams;
      expect(asked.get("provider")).toBe("google");
      expect(asked.get("code_challenge")).toBeTruthy();
      return route.fulfill({
        contentType: "text/html",
        body: `<script>location.replace("${asked.get("redirect_to")}?${answer}")</script>`,
      });
    });
  }

  test("enters and goes back to the screen they asked for", async ({ page }) => {
    const ana = await createPerson();
    await googleAnswers(page, "code=11111111-2222-4333-8444-555555555555");
    await page.route("**/auth/v1/token?grant_type=pkce", (route) =>
      route.fulfill({ json: ana.session, headers: { "access-control-allow-origin": "*" } }),
    );
    await page.goto("/ajustes");
    await google(page).click();

    await expect(page).toHaveURL(/\/ajustes$/);
    await expect(page.getByRole("region", { name: "Tu perfil" })).toContainText(ana.email);

    // Next time, on this device, Google is the one marked.
    await page.context().clearCookies();
    await page.goto("/entrar");
    await expect(google(page)).toHaveAccessibleDescription("Último usado");
  });

  test("explains what happened when the person cancels", async ({ page }) => {
    await googleAnswers(page, "error=access_denied&error_description=The+user+denied");
    await page.goto("/entrar?regreso=%2Fajustes");
    await google(page).click();

    await expect(page.getByRole("heading", { name: "No pudiste entrar con Google" })).toBeVisible();
    await expect(page.getByText("Cerraste la ventana de Google")).toBeVisible();
    await button(page, "Volver a intentar").click();
    await expect(page).toHaveURL(/\/entrar\?regreso=%2Fajustes$/);
    // It did not get them in, so it is not the way they used.
    await expect(google(page)).toHaveAccessibleDescription("");

    await page.goto("/crear-cuenta");
    await google(page).click();
    await button(page, "Volver a intentar").click();
    await expect(page).toHaveURL(/\/crear-cuenta$/);
  });

  test("a code nobody asked for does not open a session", async ({ page }) => {
    await page.goto("/entrar/listo?code=11111111-2222-4333-8444-555555555555");
    await expect(page.getByRole("heading", { name: "No pudiste entrar con Google" })).toBeVisible();
    await page.goto("/ajustes");
    await expect(page).toHaveURL(/\/entrar/);
  });
});

test.describe("creating an account", () => {
  const choice = (page: Page, name: string) => page.getByRole("radio", { name, exact: true });
  const lastUsed = (page: Page) => page.getByText("Último usado");

  test("has its own button on the public page and its own screen", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("banner").getByRole("link", { name: "Crear cuenta" }).click();
    await expect(page).toHaveURL(/\/crear-cuenta$/);
    await expect(page.getByRole("heading", { name: "Crea tu cuenta" })).toBeVisible();
    await expect(choice(page, "Crear cuenta")).toBeChecked();

    const email = newEmail();
    await page.getByLabel("Correo").fill(email);
    await button(page, "Crear mi cuenta").click();
    await page.getByLabel("Código").fill(await readCode(email));
    await sayName(page, "Ana");
    await expect(page).toHaveURL(/\/planes$/);

    // Nobody signed in needs another account.
    await page.goto("/crear-cuenta");
    await expect(page).toHaveURL(/\/planes$/);
  });

  test("changing between the two keeps the email and where the person was going", async ({
    page,
  }) => {
    await page.goto("/entrar?regreso=%2Fajustes");
    await button(page, "Usar contraseña").click();
    await page.getByLabel("Correo").fill("ana@correo.com");

    await page.getByText("Crear cuenta", { exact: true }).click();
    await expect(page).toHaveURL(/\/crear-cuenta\?regreso=%2Fajustes$/);
    await expect(page.getByLabel("Correo")).toHaveValue("ana@correo.com");
    await expect(button(page, "Crear mi cuenta")).toBeVisible();
    await expect(page.getByLabel("Contraseña", { exact: true })).toBeHidden();

    await page.reload();
    await expect(page.getByRole("heading", { name: "Crea tu cuenta" })).toBeVisible();
    await page.getByText("Entrar", { exact: true }).click();
    await expect(page).toHaveURL(/\/entrar\?regreso=%2Fajustes$/);
    await expect(page.getByRole("heading", { name: "Entra a tu cuenta" })).toBeVisible();
  });

  test("a password can be chosen from there, and going back returns there", async ({ page }) => {
    await page.goto("/crear-cuenta");
    await page.getByRole("link", { name: "Créala aquí" }).click();
    await expect(page).toHaveURL(/\/contrasena$/);
    await page.getByRole("link", { name: "Regresar" }).click();
    await expect(page).toHaveURL(/\/crear-cuenta$/);
  });

  test("whoever already had an account gets into it from there", async ({ page }) => {
    const ana = await createPerson("Ana");
    await page.goto("/crear-cuenta");
    await page.getByLabel("Correo").fill(ana.email);
    await button(page, "Crear mi cuenta").click();
    await page.getByLabel("Código").fill(await readCode(ana.email, 2));
    await expect(page).toHaveURL(/\/planes$/);
  });

  test("the way used last time is marked, and only on this device", async ({ page }) => {
    const email = newEmail();
    await page.goto("/entrar");
    await expect(button(page, "Mandarme un código")).toBeEnabled();
    await expect(lastUsed(page)).toBeHidden();
    await askForCode(page, email);
    await page.getByLabel("Código").fill(await readCode(email));
    await sayName(page, "Ana");
    await expect(page).toHaveURL(/\/planes$/);

    await button(page, "Tu perfil").click();
    await button(page, "Cerrar sesión").click();
    await button(page, "En este dispositivo").click();
    await expect(page).toHaveURL(/\/entrar$/);
    await expect(lastUsed(page)).toHaveCount(1);
    await expect(button(page, "Mandarme un código")).toHaveAccessibleDescription("Último usado");

    // It moves with the button, and somebody making an account has not used any.
    await button(page, "Usar contraseña").click();
    await expect(button(page, "Usar un código")).toHaveAccessibleDescription("Último usado");
    await page.getByText("Crear cuenta", { exact: true }).click();
    await expect(lastUsed(page)).toBeHidden();
  });
});

test.describe("the menu of the photo", () => {
  test("says whose account it is and leads to Ajustes, also with the keyboard", async ({
    page,
    context,
  }) => {
    const ana = await createPerson("Ana García");
    await ana.enter(context);
    await page.goto("/planes");
    const photo = button(page, "Tu perfil");
    await expect(photo).toHaveAttribute("aria-expanded", "false");
    await photo.focus();
    await page.keyboard.press("Enter");
    await expect(photo).toHaveAttribute("aria-expanded", "true");
    await expect(page.getByText("Ana García", { exact: true })).toBeVisible();
    await expect(page.getByText(ana.email)).toBeVisible();

    await page.keyboard.press("Escape");
    await expect(page.getByText(ana.email)).toBeHidden();
    await expect(photo).toBeFocused();

    await photo.click();
    await page.locator("[popover]").getByRole("link", { name: "Ajustes" }).click();
    await expect(page).toHaveURL(/\/ajustes$/);
  });

  test("opens under the photo, inside the screen", async ({ page, context }) => {
    await (await createPerson()).enter(context);
    await page.goto("/planes");
    for (const width of [320, 390, 767, 768, 1440]) {
      await page.setViewportSize({ width, height: 800 });
      await button(page, "Tu perfil").click();
      const menu = page.locator("[popover]:popover-open");
      await expect(menu).toBeVisible();
      const photo = await button(page, "Tu perfil").boundingBox();
      // Without the spring: where it ends up, not where it goes through.
      const box = await menu.evaluate((node: HTMLElement) => ({
        left: node.offsetLeft,
        top: node.offsetTop,
        right: node.offsetLeft + node.offsetWidth,
      }));
      if (!photo) throw new Error("The photo is not on the screen");
      expect(box.left, `${width}`).toBeGreaterThanOrEqual(0);
      expect(box.top - (photo.y + photo.height), `${width}`).toBeGreaterThanOrEqual(0);
      expect(box.top - (photo.y + photo.height), `${width}`).toBeLessThan(16);
      expect(Math.abs(box.right - (photo.x + photo.width)), `${width}`).toBeLessThan(8);
      await page.keyboard.press("Escape");
      await expect(menu).toBeHidden();
    }
  });

  test("can be left without signing out", async ({ page, context }) => {
    const ana = await createPerson();
    await ana.enter(context);
    await page.goto("/planes");
    await button(page, "Tu perfil").click();
    await button(page, "Cerrar sesión").click();
    const sheet = page.getByRole("dialog", { name: "Cerrar sesión" });
    await expect(sheet).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(sheet).toBeHidden();
    await expect(page).toHaveURL(/\/planes$/);
    expect(await ana.isOpen()).toBe(true);
  });
});

test.describe("the profile", () => {
  /** A 900 × 600 JPEG drawn in the browser, with the place where it was taken written inside. */
  async function photoWithPlace(page: Page) {
    const base64 = await page.evaluate(() => {
      const canvas = document.createElement("canvas");
      canvas.width = 900;
      canvas.height = 600;
      const context = canvas.getContext("2d");
      if (!context) throw new Error("no canvas");
      context.fillStyle = "teal";
      context.fillRect(0, 0, 900, 600);
      return canvas.toDataURL("image/jpeg").split(",")[1] ?? "";
    });
    const jpeg = Buffer.from(base64, "base64");
    const note = Buffer.from("GPS 19.4326,-99.1332");
    const segment = Buffer.concat([Buffer.from([0xff, 0xfe, 0, note.length + 2]), note]);
    return Buffer.concat([jpeg.subarray(0, 2), segment, jpeg.subarray(2)]);
  }

  /** Width and height written in the header of a JPEG. */
  function jpegSize(jpeg: Buffer) {
    for (let at = 2; at < jpeg.length; at += 2 + jpeg.readUInt16BE(at + 2)) {
      const marker = jpeg.readUInt8(at + 1);
      if (marker === 0xc0 || marker === 0xc2) {
        return { width: jpeg.readUInt16BE(at + 7), height: jpeg.readUInt16BE(at + 5) };
      }
    }
    throw new Error("Not a JPEG");
  }

  test("a photo is cropped, shrunk and cleaned before it leaves the device", async ({
    page,
    context,
  }) => {
    const ana = await createPerson();
    await ana.enter(context);
    await page.goto("/ajustes");
    await button(page, "Editar perfil").click();
    const sheet = page.getByRole("dialog", { name: "Editar perfil" });
    const chooser = sheet.locator('input[type="file"]');

    await chooser.setInputFiles({
      name: "recibo.pdf",
      mimeType: "application/pdf",
      buffer: Buffer.from("%PDF-1.7"),
    });
    await expect(sheet.getByText("No pudimos abrir ese archivo")).toBeVisible();

    const original = await photoWithPlace(page);
    expect(original.includes("GPS")).toBe(true);
    await chooser.setInputFiles({ name: "ana.jpg", mimeType: "image/jpeg", buffer: original });
    await expect(sheet.locator('img[src^="blob:"]')).toBeVisible();
    await sheet.getByLabel("Tu nombre o apodo").fill("Ana Sofía");
    await button(page, "Guardar").click();
    await expect(sheet).toBeHidden();

    const profile = page.getByRole("region", { name: "Tu perfil" });
    await expect(profile).toContainText("Ana Sofía");
    const shown = profile.locator('img[src*="/storage/v1/object/sign/avatars/"]');
    await expect(shown).toBeVisible();
    await expect
      .poll(() => shown.evaluate((image: HTMLImageElement) => image.naturalWidth))
      .toBe(256);

    const photos = ana.client.storage.from("avatars");
    const files = (await photos.list(ana.userId)).data ?? [];
    expect(files).toHaveLength(1);
    const { data } = await photos.download(`${ana.userId}/${files[0]?.name}`);
    if (!data) throw new Error("The photo was not stored");
    const stored = Buffer.from(await data.arrayBuffer());
    expect(jpegSize(stored)).toEqual({ width: 256, height: 256 });
    expect(stored.length).toBeLessThanOrEqual(100 * 1024);
    expect(stored.includes("GPS")).toBe(false);

    await button(page, "Editar perfil").click();
    await button(page, "Quitar foto").click();
    await button(page, "Guardar").click();
    await expect(sheet).toBeHidden();
    await expect(profile.getByRole("img", { name: "Ana Sofía" })).toHaveText("AS");
    expect((await photos.list(ana.userId)).data).toEqual([]);
  });

  test("a name is needed and has a limit", async ({ page, context }) => {
    const luis = await createPerson(null);
    await luis.enter(context);
    await page.goto("/planes");
    await expect(page).toHaveURL(/\/bienvenida$/);

    await button(page, "Listo").click();
    await expect(page.getByText("Escribe tu nombre o tu apodo")).toBeVisible();
    await page.getByLabel("Tu nombre o apodo").fill("L".repeat(41));
    await button(page, "Listo").click();
    await expect(page.getByText("Es muy largo: usa hasta 40 caracteres")).toBeVisible();
    await sayName(page, "Luis");
    await expect(page).toHaveURL(/\/planes$/);
  });

  test("the theme follows the person to another device", async ({ page, context, browser }) => {
    const ana = await createPerson();
    await ana.enter(context);
    await page.emulateMedia({ colorScheme: "light" });
    await page.goto("/ajustes");
    const saved = page.waitForResponse(
      (response) => response.url().includes("/profiles") && response.request().method() === "PATCH",
    );
    await page.getByRole("group", { name: "Tema" }).getByText("Oscuro").click();
    expect((await saved).ok()).toBe(true);

    const laptop = await browser.newContext({ colorScheme: "light" });
    await (await signInDevice(ana.email, 1)).enter(laptop);
    const other = await laptop.newPage();
    await other.goto("/planes");
    await expect(other.locator("html")).toHaveAttribute("data-theme", "dark");
    await laptop.close();
  });
});

test.describe("leaving", () => {
  test("closes the session here and keeps the other devices", async ({ page, context }) => {
    const phone = await createPerson();
    const laptop = await signInDevice(phone.email, 1);
    await phone.enter(context);
    await page.goto("/ajustes");
    await page.getByRole("button", { name: /Cerrar sesión/ }).click();
    await button(page, "En este dispositivo").click();

    await expect(page).toHaveURL(/\/entrar$/);
    await page.goto("/planes");
    await expect(page).toHaveURL(/\/entrar$/);
    expect(await laptop.isOpen()).toBe(true);
  });

  test("closes every session at once, also in the other tabs", async ({ page, context }) => {
    const phone = await createPerson();
    const laptop = await signInDevice(phone.email, 1);
    await phone.enter(context);
    const otherTab = await context.newPage();
    await otherTab.goto("/planes");
    await expect(otherTab.getByRole("heading", { level: 1, name: "Planes" })).toBeVisible();
    await page.goto("/ajustes");
    await page.getByRole("button", { name: /Cerrar sesión/ }).click();
    await button(page, "En todos mis dispositivos").click();

    await expect(page).toHaveURL(/\/entrar$/);
    await expect(otherTab).toHaveURL(/\/entrar/);
    expect(await laptop.isOpen()).toBe(false);
  });

  test("deletes the account with everything in it", async ({ page, context }) => {
    const ana = await createPerson();
    await ana.client.storage
      .from("avatars")
      .upload(`${ana.userId}/11111111-2222-4333-8444-555555555555.jpg`, Buffer.from("photo"), {
        contentType: "image/jpeg",
      });
    await ana.enter(context);
    await page.goto("/ajustes");
    await page.evaluate(() => localStorage.setItem("yq-sign-in", "google"));
    await page.getByRole("button", { name: /Eliminar mi cuenta/ }).click();
    const sheet = page.getByRole("dialog", { name: "Eliminar mi cuenta" });
    const remove = sheet.getByRole("button", { name: "Eliminar mi cuenta" });

    await remove.click();
    await expect(sheet.getByText("Escribe la palabra ELIMINAR completa")).toBeVisible();
    await sheet.getByLabel("Escribe ELIMINAR para confirmar").fill("eliminar");
    await remove.click();

    await expect(page).toHaveURL(/\/entrar$/);
    await expect(page.getByText("Tu cuenta se eliminó")).toBeVisible();
    await expect(page.getByText("Último usado")).toBeHidden();
    expect(await ana.isOpen()).toBe(false);
    // The token handed out before lives for up to an hour, but there is nothing left to find.
    expect((await ana.client.storage.from("avatars").list(ana.userId)).data).toEqual([]);
    expect((await ana.client.from("profiles").select("id")).data).toEqual([]);
  });

  test("asks to sign in again before deleting after 15 minutes", async ({ page, context }) => {
    const ana = await createPerson();
    await ana.enter(context);
    await page.clock.install({ time: Date.now() + 20 * 60_000 });
    await page.goto("/ajustes");
    await page.getByRole("button", { name: /Eliminar mi cuenta/ }).click();
    await button(page, "Volver a entrar").click();

    await expect(page).toHaveURL(/\/entrar\?regreso=%2Fajustes$/);
    expect((await ana.client.from("profiles").select("id")).data).toHaveLength(1);
  });

  test("a device left behind notices that the account is gone", async ({ page, context }) => {
    const phone = await createPerson();
    await phone.enter(context);
    const { error } = await phone.client.rpc("delete_my_account");
    expect(error).toBeNull();

    await page.goto("/planes");
    await expect(page).toHaveURL(/\/entrar$/);
  });
});

test("every screen tells the browser what it may do", async ({ request }) => {
  for (const path of ["/", "/entrar", "/planes"]) {
    const headers = (await request.get(path)).headers();
    const policy = headers["content-security-policy"] ?? "";
    expect(policy).toContain("frame-ancestors 'none'");
    expect(policy).toContain("frame-src https://challenges.cloudflare.com");
    expect(policy).toMatch(
      /connect-src 'self' http:\/\/127\.0\.0\.1:54321 ws:\/\/127\.0\.0\.1:54321/,
    );
    expect(headers["strict-transport-security"]).toContain("max-age=");
    expect(headers["x-content-type-options"]).toBe("nosniff");
    expect(headers["referrer-policy"]).toBe("strict-origin-when-cross-origin");
    expect(headers).not.toHaveProperty("x-powered-by");
  }
});
