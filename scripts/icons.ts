import { mkdir, readFile } from "node:fs/promises";
import sharp from "sharp";

/*
 * Makes the icons of the installed app from src/app/icon.svg: `npm run icons`. Phones cut icons to their
 * own shape, so the "maskable" one and Apple's fill the whole square, with the drawing inside the safe
 * circle (80 % of the width). https://web.dev/articles/maskable-icon
 */

const VIOLET = "#6f1ed7";
const svg = await readFile("src/app/icon.svg", "utf8");
const mark = /<path[^>]*\/>/.exec(svg)?.[0];
if (!mark) throw new Error("icon.svg no longer has one path for the ticket");

const square = (content: string, background = "") =>
  Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">${background}${content}</svg>`,
  );
const full = `<rect width="64" height="64" fill="${VIOLET}"/>`;
const smaller = (scale: number) =>
  `<g transform="translate(32 32) scale(${scale}) translate(-32 -32)">${mark}</g>`;

async function save(path: string, picture: Buffer, size: number) {
  await sharp(picture, { density: (72 * size) / 64 })
    .resize(size, size)
    .png({ compressionLevel: 9, palette: true })
    .toFile(path);
  console.log(path);
}

await mkdir("public/icons", { recursive: true });
await save("public/icons/icon-192.png", Buffer.from(svg), 192);
await save("public/icons/icon-512.png", Buffer.from(svg), 512);
await save("public/icons/maskable-512.png", square(smaller(0.82), full), 512);
await save("src/app/apple-icon.png", square(smaller(0.95), full), 180);
// Android paints the badge of a notice in one color: only its shape counts.
await save("public/icons/badge-96.png", square(smaller(1.2)), 96);
