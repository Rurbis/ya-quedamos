import type { Page } from "@playwright/test";

/** What the AI of the tests (fake-ai.ts) does with a photo, by how wide it is. */
export const TICKET_WIDTHS = {
  good: 600,
  doesNotAddUp: 610,
  notATicket: 620,
  busy: 630,
  misread: 640,
  withDiscount: 650,
} as const;

/** A photo of a ticket, as the gallery of a phone would give it. */
export async function ticketPhoto(page: Page, kind: keyof typeof TICKET_WIDTHS) {
  const data = await page.evaluate(async (width) => {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = 1000;
    const paint = canvas.getContext("2d");
    if (!paint) throw new Error("This browser cannot draw");
    paint.fillStyle = "#6b4f3a";
    paint.fillRect(0, 0, width, 1000);
    paint.fillStyle = "#fbfaf5";
    paint.fillRect(90, 60, width - 180, 880);
    paint.fillStyle = "#222";
    paint.font = "28px monospace";
    const lines = [
      "   TACOS DON BETO",
      "   18/12/26  21:40",
      "",
      "3 PASTOR      75.00",
      "1 GUACAMOLE   90.00",
      "1 JAMAICA     35.00",
      "",
      "PROPINA       20.00",
      "TOTAL        220.00",
    ];
    lines.forEach((line, row) => paint.fillText(line, 120, 150 + row * 64));
    return canvas.toDataURL("image/jpeg", 0.8).split(",")[1] ?? "";
  }, TICKET_WIDTHS[kind]);
  return { name: "ticket.jpg", mimeType: "image/jpeg", buffer: Buffer.from(data, "base64") };
}
