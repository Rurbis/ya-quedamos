/*
 * A mark that tells one photo from another, to know that a ticket is already in the Plan before spending
 * another reading on it. It keeps only the big shapes of light and shadow, as waves that repeat up to 15
 * times across the photo, and of each wave only its sign (a "perceptual hash"). That survives what an app
 * does to a photo when it sends it. Another photo of the same ticket has another mark.
 *
 * The database compares them: find_same_ticket() in 20261231100000_same_ticket.sql.
 */

/** How many waves in each direction. All together, 256 bits. */
const WAVES = 16;
/** The photo as a grid of this many points a side, each one the average of a square of pixels. */
const POINTS = 32;
const SQUARE = 8;
/** What the photo is drawn at to take its mark, whatever its shape. */
export const MARK_SIDE = POINTS * SQUARE;

/** How high each wave is at each point: a cosine transform (DCT-II), without its scale. */
const HEIGHTS = Array.from({ length: WAVES }, (_, wave) =>
  Array.from({ length: POINTS }, (_, point) =>
    Math.cos(((2 * point + 1) * wave * Math.PI) / (2 * POINTS)),
  ),
);

/** How much of each wave a row of points has. */
const wavesOf = (points: readonly number[]) =>
  HEIGHTS.map((heights) =>
    heights.reduce((sum, height, point) => sum + height * (points[point] ?? 0), 0),
  );

/** Rows turn into columns. */
const turn = (rows: readonly (readonly number[])[]) =>
  (rows[0] ?? []).map((_, column) => rows.map((row) => row[column] ?? 0));

/** How bright each point of the grid is, row by row, from pixels as RGBA. */
function lightsOf(pixels: Uint8ClampedArray): number[][] {
  const lights = Array.from({ length: POINTS }, () => Array<number>(POINTS).fill(0));
  for (let y = 0; y < MARK_SIDE; y++) {
    const row = lights[Math.floor(y / SQUARE)] ?? [];
    for (let x = 0; x < MARK_SIDE; x++) {
      const at = (y * MARK_SIDE + x) * 4;
      const light =
        (pixels[at] ?? 0) * 299 + (pixels[at + 1] ?? 0) * 587 + (pixels[at + 2] ?? 0) * 114;
      const point = Math.floor(x / SQUARE);
      row[point] = (row[point] ?? 0) + light;
    }
  }
  return lights;
}

/** 64 hexadecimal digits, from the pixels of a photo of MARK_SIDE by MARK_SIDE. */
export function markOf(pixels: Uint8ClampedArray): string {
  const waves = turn(turn(lightsOf(pixels).map(wavesOf)).map(wavesOf)).flat();
  const bits = waves.map((amount) => (amount > 0 ? "1" : "0")).join("");
  return bits.replace(/.{4}/g, (digit) => Number.parseInt(digit, 2).toString(16));
}

/** Nothing when this browser does not let anybody look at the pixels: then the ticket is just read. */
export function drawMark(image: ImageBitmap): string | undefined {
  const canvas = document.createElement("canvas");
  canvas.width = MARK_SIDE;
  canvas.height = MARK_SIDE;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) return undefined;
  context.fillStyle = "white";
  context.fillRect(0, 0, MARK_SIDE, MARK_SIDE);
  context.imageSmoothingQuality = "high";
  context.drawImage(image, 0, 0, MARK_SIDE, MARK_SIDE);
  return markOf(context.getImageData(0, 0, MARK_SIDE, MARK_SIDE).data);
}
