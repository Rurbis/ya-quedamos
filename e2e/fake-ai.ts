import { createServer, type IncomingMessage } from "node:http";

/*
 * Stands in for the AI of Cloudflare in the tests (src/lib/ai/workers-ai.ts): it costs nothing and always
 * answers the same. What it answers depends on how wide the photo is: see e2e/tickets.ts.
 * Run by playwright.config.ts with `node e2e/fake-ai.ts`.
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
  // It took the taxes for the total.
  640: { ...RECEIPT, total: 30.34 },
  // 110.50, less a discount of 20: it took the price in the name of the discount for something bought, and
  // the total before it.
  650: {
    ...RECEIPT,
    shop: "Súper La Esquina",
    category: "groceries",
    items: [
      { name: "Agua mineral", quantity: 1, amount: 0.5 },
      { name: "Refresco 2X$90", quantity: 1, amount: 90 },
    ],
    tip: 0,
    total: 110.5,
  },
};

/** What it says when it is told that its answer does not add up. The rest answer the same. */
const SECOND_ANSWERS: Readonly<Record<number, object>> = { 640: RECEIPT };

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

type Part = { type: string; image_url?: { url: string } };
type Question = { messages: { role: string; content: string | Part[] }[] };

async function readBody(request: IncomingMessage): Promise<Question> {
  const chunks: Buffer[] = [];
  for await (const chunk of request) chunks.push(chunk as Buffer);
  return JSON.parse(Buffer.concat(chunks).toString()) as Question;
}

createServer((request, response) => {
  // Playwright asks whether it is ready.
  if (request.method === "GET") return response.end();

  void readBody(request).then(({ messages }) => {
    const parts = messages.flatMap(({ content }) => (typeof content === "string" ? [] : content));
    const url = parts.find(({ type }) => type === "image_url")?.image_url?.url ?? "";
    const width = widthOf(Buffer.from(url.slice(url.indexOf(",") + 1), "base64"));
    const isSecond = messages.some(({ role }) => role === "assistant");
    const answer = (isSecond && SECOND_ANSWERS[width]) || ANSWERS[width];
    // Long enough to see that it is reading, like the real one.
    setTimeout(() => {
      if (!answer) {
        response.writeHead(429);
        return response.end("3040: Capacity temporarily exceeded, please try again.");
      }
      response.writeHead(200, { "Content-Type": "application/json" });
      response.end(
        JSON.stringify({
          choices: [{ finish_reason: "stop", message: { content: JSON.stringify(answer) } }],
          usage: { prompt_tokens: 800, completion_tokens: 200 },
        }),
      );
    }, 700);
  });
}).listen(3901, "127.0.0.1");
