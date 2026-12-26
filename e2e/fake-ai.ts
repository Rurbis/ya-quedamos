import { createServer, type IncomingMessage } from "node:http";

/*
 * Stands in for Gemini in the tests: it speaks the same HTTP (src/lib/ai/gemini.ts), costs nothing and
 * always answers the same. What it answers depends on how wide the photo is: see e2e/tickets.ts.
 * Run by playwright.config.ts with `node e2e/fake-gemini.ts`.
 */

const RECEIPT = {
  is_receipt: true,
  shop: "Tacos Don Beto",
  date: "2026-12-18",
  currency: null,
  items: [
    { name: "Tacos al pastor", quantity: 3, amount: 75 },
    { name: "Guacamole", quantity: 1, amount: 90 },
    { name: "Agua de jamaica", quantity: 1, amount: 35 },
  ],
  tax_added: 0,
  tip: 20,
  discount: 0,
  total: 220,
  category: "food",
  doubtful: [] as string[],
};

const ANSWERS: Readonly<Record<number, object>> = {
  600: RECEIPT,
  // The total does not add up, and the day has not come yet.
  610: { ...RECEIPT, total: 320, date: "2099-01-01", doubtful: ["shop"] },
  620: { ...RECEIPT, is_receipt: false, shop: null, items: [], total: null },
};

/** How wide a JPEG is: it says so in its "start of frame". */
function widthOf(photo: Buffer): number {
  let at = 2;
  while (at < photo.length) {
    const marker = photo.readUInt8(at + 1);
    if (marker >= 0xc0 && marker <= 0xc3) return photo.readUInt16BE(at + 7);
    at += 2 + photo.readUInt16BE(at + 2);
  }
  return 0;
}

type Interaction = { input: { type: string; data?: string }[] };

async function readBody(request: IncomingMessage): Promise<Interaction> {
  const chunks: Buffer[] = [];
  for await (const chunk of request) chunks.push(chunk as Buffer);
  return JSON.parse(Buffer.concat(chunks).toString()) as Interaction;
}

createServer((request, response) => {
  const reply = (status: number, body: object) => {
    response.writeHead(status, { "Content-Type": "application/json" });
    response.end(JSON.stringify(body));
  };
  // Playwright asks whether it is ready.
  if (request.method === "GET") return reply(200, {});

  void readBody(request).then(({ input }) => {
    const photo = input.find(({ type }) => type === "image")?.data ?? "";
    const answer = ANSWERS[widthOf(Buffer.from(photo, "base64"))];
    // Long enough to see that it is reading, like the real one.
    setTimeout(() => {
      if (!answer) {
        return reply(503, { error: { code: "service_unavailable", message: "Overloaded" } });
      }
      reply(200, {
        status: "completed",
        steps: [
          { type: "model_output", content: [{ type: "text", text: JSON.stringify(answer) }] },
        ],
        usage: { total_input_tokens: 1500, total_output_tokens: 300 },
      });
    }, 700);
  });
}).listen(3901, "127.0.0.1");
