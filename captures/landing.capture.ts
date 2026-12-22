import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { expect, test, type Locator, type Page } from "@playwright/test";
import sharp from "sharp";
import type { Device } from "../e2e/accounts";
import { skipEntrance } from "../e2e/helpers";
import { callDatabase, newSettlement } from "../e2e/plans";
import { ticketPhoto } from "../e2e/tickets";
import { createCast, createCouple, createFlat, createParty, createTrip } from "./people";

const OUTPUT = path.join("public", "landing");
const THEMES = ["light", "dark"] as const;
type Theme = (typeof THEMES)[number];

// A common phone, at twice the size so that it is sharp on the screens of today.
test.use({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  hasTouch: true,
  isMobile: true,
  actionTimeout: 8_000,
});

const button = (page: Page, name: string | RegExp) =>
  page.getByRole("button", { name, exact: true });
const sheet = (page: Page, name: string) => page.getByRole("dialog", { name, exact: true });

async function takePicture(page: Page, name: string, theme: Theme) {
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await page.waitForTimeout(1_200); // Until the amounts stop rolling.
  const png = await page.screenshot({ animations: "disabled", caret: "hide" });
  await sharp(png)
    .webp({ quality: 82, effort: 6 })
    .toFile(path.join(OUTPUT, `${name}-${theme}.webp`));
}

async function openPlan(page: Page, planId: string, screen = "") {
  await page.goto(`/planes/${planId}${screen}`);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByRole("status").filter({ hasText: /^Cargando/ })).toHaveCount(0);
}

/** Scrolls until something is under the top bar, to show the lower part of a long screen. */
const showInMiddle = (part: Locator) =>
  part.evaluate((element) => {
    window.scrollTo(0, window.scrollY + element.getBoundingClientRect().top - 420);
  });

/** Holds every animation still, so each frame of the video shows an exact moment. */
async function freeze(page: Page) {
  const devtools = await page.context().newCDPSession(page);
  await devtools.send("Animation.enable");
  const setRate = (playbackRate: number) =>
    devtools.send("Animation.setPlaybackRate", { playbackRate });
  await setRate(0);
  return { release: () => setRate(1) };
}

const FPS = 30;

/** A video made of screenshots: every moment is drawn, whatever the computer is doing. */
class Film {
  private readonly folder = mkdtempSync(path.join(tmpdir(), "yq-film-"));
  private count = 0;

  constructor(private readonly page: Page) {}

  private save(frame: Buffer) {
    const name = `${String(this.count).padStart(4, "0")}.png`;
    writeFileSync(path.join(this.folder, name), frame);
    this.count += 1;
  }

  async hold(seconds: number) {
    const frame = await this.page.screenshot({ caret: "hide" });
    for (let index = 0; index < seconds * FPS; index += 1) this.save(frame);
  }

  /** Draws what moves on the screen from the start until `seconds`. */
  async play(seconds: number) {
    for (let index = 0; index <= seconds * FPS; index += 1) {
      await this.page.evaluate(
        (time) => {
          for (const animation of document.getAnimations()) animation.currentTime = time;
        },
        (index * 1000) / FPS,
      );
      this.save(await this.page.screenshot({ caret: "hide" }));
    }
  }

  async develop(name: string) {
    const target = path.join(OUTPUT, name);
    const frames = path.join(this.folder, "%04d.png");
    const scale = "scale=600:-2:flags=lanczos,format=yuv420p";
    execFileSync("ffmpeg", [
      ...["-y", "-loglevel", "error", "-framerate", String(FPS), "-i", frames],
      ...["-vf", scale, "-c:v", "libx264", "-preset", "veryslow", "-crf", "27"],
      ...["-movflags", "+faststart", "-an", `${target}.mp4`],
    ]);
    rmSync(this.folder, { recursive: true });
  }
}

/** The last payment of the trip arrives and everybody is even. */
async function filmTheEnd(page: Page, theme: Theme) {
  const film = new Film(page);
  await page.waitForTimeout(1_200);
  await film.hold(0.9);
  const { release } = await freeze(page);
  await button(page, "Confirmar").click();
  const party = sheet(page, "¡Ya quedaron!");
  await expect(party).toHaveAttribute("open", "");
  await film.play(3.6);
  // The party looks the same in both themes, so one still is enough for the two videos.
  if (theme === "light") await takeStill(page, "fiesta");
  await party.getByRole("button", { name: "Listo" }).dispatchEvent("click");
  await expect(party).not.toHaveAttribute("open", "");
  await film.play(0.8);
  await release();
  await page.waitForTimeout(1_500);
  await film.hold(1.2);
  await film.develop(`fiesta-${theme}`);
}

async function takeStill(page: Page, name: string) {
  await page.evaluate(() => {
    for (const animation of document.getAnimations()) animation.currentTime = 1_450;
  });
  const png = await page.screenshot({ caret: "hide" });
  await sharp(png)
    .resize({ width: 600 })
    .webp({ quality: 80, effort: 6 })
    .toFile(path.join(OUTPUT, `${name}.webp`));
}

async function chooseItems(split: Locator, person: string, items: RegExp[]) {
  await split
    .getByRole("group", { name: "¿De quién es lo que vas a tocar?" })
    .getByText(person, { exact: true })
    .click();
  for (const item of items) await split.getByRole("checkbox", { name: item }).check();
}

async function scanTicket(page: Page, theme: Theme) {
  await button(page, "Escanear").click();
  await sheet(page, "Escanear ticket")
    .locator('input[type="file"]')
    .setInputFiles(await ticketPhoto(page, "good"));
  const form = sheet(page, "Nuevo gasto");
  await expect(form.getByText(/leída por inteligencia artificial/)).toBeVisible();
  await takePicture(page, "ticket", theme);

  await form.getByRole("button", { name: /Toca para dividir por artículo/ }).click();
  const split = sheet(page, "¿Cómo se divide?");
  await split.getByText("Artículos", { exact: true }).first().click();
  await chooseItems(split, "Luis Pérez", [/Tacos al pastor/]);
  await chooseItems(split, "Sofía Ruiz", [/Guacamole/]);
  await chooseItems(split, "Diego Mora", [/Tacos al pastor/, /Guacamole/]);
  await chooseItems(split, "Tú", [/Agua de jamaica/]);
  await takePicture(page, "dividir", theme);
}

for (const theme of THEMES) {
  test(`pictures in ${theme}`, async ({ browser }) => {
    mkdirSync(OUTPUT, { recursive: true });
    const cast = await createCast();
    const flat = await createFlat(cast);
    const couple = await createCouple(cast);
    const party = await createParty(cast);
    const trip = await createTrip(cast);

    const openAs = async (person: Device) => {
      const context = await browser.newContext({
        colorScheme: theme,
        viewport: { width: 390, height: 844 },
        deviceScaleFactor: 2,
        hasTouch: true,
        isMobile: true,
        baseURL: "http://localhost:3000",
      });
      await person.enter(context);
      const page = await context.newPage();
      await skipEntrance(page);
      return page;
    };

    await callDatabase(cast.ana.client.rpc("mark_notifications_read"));
    const page = await openAs(cast.ana);
    for (const [name, planId] of [
      ["viaje", trip],
      ["depa", flat],
      ["pareja", couple],
      ["posada", party],
    ] as const) {
      await openPlan(page, planId);
      await takePicture(page, name, theme);
    }
    await page.goto("/planes");
    await expect(page.getByRole("link", { name: /Viaje a la playa/ })).toBeVisible();
    await takePicture(page, "planes", theme);

    await openPlan(page, trip, "?ver=saldos");
    await showInMiddle(page.getByText("Para quedar a mano").first());
    await takePicture(page, "saldos", theme);
    await openPlan(page, trip, "/graficas");
    await takePicture(page, "graficas", theme);
    await openPlan(page, trip);
    await scanTicket(page, theme);

    // Two friends already paid; the third one says so and Ana answers.
    await newSettlement(cast.ana, trip, { from: 2, to: 0, amountMinor: 130_000 });
    await newSettlement(cast.ana, trip, { from: 3, to: 0, amountMinor: 150_000 });
    await newSettlement(cast.luis, trip, { from: 1, to: 0, amountMinor: 70_000 });
    await openPlan(page, trip, "/actividad");
    await takePicture(page, "actividad", theme);
    await openPlan(page, trip);
    await expect(button(page, "Confirmar")).toBeVisible();
    await takePicture(page, "pago", theme);
    await filmTheEnd(page, theme);
  });
}
