/** The empty margin that readers need around the code, in squares (ISO/IEC 18004). */
const MARGIN = 4;

export type QrDrawing = {
  /** How many squares it has on each side, with its margin: the viewBox. */
  size: number;
  /** The dark squares, as the path of an SVG. */
  path: string;
};

/** The QR code of a text. What makes it only loads the first time somebody wants to see one. */
export async function drawQr(text: string): Promise<QrDrawing> {
  const { encode } = await import("uqr");
  const { data, size } = encode(text, { ecc: "M", border: MARGIN });
  // One rectangle for each run of dark squares, so no line shows between them.
  const path = data
    .flatMap((row, y) => {
      const runs = row
        .map((dark) => (dark ? "1" : "0"))
        .join("")
        .matchAll(/1+/g);
      return [...runs].map(({ 0: run, index: x }) => `M${x} ${y}h${run.length}v1h-${run.length}z`);
    })
    .join("");
  return { size, path };
}
