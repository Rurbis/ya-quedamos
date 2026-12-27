import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { expect, it } from "vitest";
import { getPlatformProxy } from "wrangler";
import { createGeminiParser } from "@/lib/ai/gemini";
import { ReceiptParserError, type ReceiptParser, type TokenUsage } from "@/lib/ai/receipt-parser";
import { createWorkersAiParser, type WorkersAi } from "@/lib/ai/workers-ai";
import { MAX_TICKET_BYTES, fitTicket, ticketParts } from "@/lib/receipts/ticket-photo";
import { DEFAULT_MODEL } from "@/lib/worker/secret-routes";
import { average, expectedSchema, scoreReceipt, type ExpectedTicket, type Score } from "./score";

/*
 * Measures how well the AI reads real tickets (SPEC-receipts.md §7). It uses the real AI and the free
 * neurons of the day, so it is run by hand: `npm run eval:receipts`. README.md, in this folder, says how.
 */

const FOLDER = path.resolve(process.env.RECEIPTS_DIR ?? "../tickets-reales");
const MODELS = (process.env.RECEIPT_MODELS ?? DEFAULT_MODEL).split(",");
/** SPEC.md §20. */
const GOALS = { shop: 0.9, date: 0.9, total: 0.9, items: 0.8 };
const AT_ONCE = 4;

type Ticket = Readonly<{ name: string; photos: Uint8Array[]; expected: ExpectedTicket }>;

/** The photo as the phone would send it. */
async function shrink(file: string): Promise<Uint8Array> {
  const { data, info } = await sharp(file).rotate().toBuffer({ resolveWithObject: true });
  const size = fitTicket(info.width, info.height);
  for (const quality of [85, 70, 55, 40]) {
    const photo = await sharp(data).resize(size).jpeg({ quality }).toBuffer();
    if (photo.length <= MAX_TICKET_BYTES) return photo;
  }
  throw new Error(`${file} is too heavy`);
}

/** The parts of it that the phone would send. */
async function cut(photo: Uint8Array): Promise<Uint8Array[]> {
  const { width, height } = await sharp(photo).metadata();
  const parts = ticketParts(width, height);
  if (parts.length === 1) return [photo];
  return Promise.all(
    parts.map((part) =>
      sharp(photo)
        .extract({ left: 0, top: part.y, width, height: part.height })
        .jpeg({ quality: 85 })
        .toBuffer(),
    ),
  );
}

async function readTickets(): Promise<Ticket[]> {
  const files = await readdir(FOLDER);
  const photos = files.filter((file) => /\.(jpe?g|png|webp)$/i.test(file));
  return Promise.all(
    photos.map(async (file) => {
      const { name } = path.parse(file);
      const answer = await readFile(path.join(FOLDER, `${name}.json`), "utf8");
      return {
        name,
        photos: await cut(await shrink(path.join(FOLDER, file))),
        expected: expectedSchema.parse(JSON.parse(answer)),
      };
    }),
  );
}

/** The one the app would use for this model. */
async function connect(
  model: string,
): Promise<{ parser: ReceiptParser; disconnect?: () => Promise<void> }> {
  if (!model.startsWith("@cf/")) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) throw new Error("Write GEMINI_API_KEY in .env.local first");
    return { parser: createGeminiParser({ apiKey, model }) };
  }
  // https://developers.cloudflare.com/workers/wrangler/api/#getplatformproxy
  const { env, dispose } = await getPlatformProxy<{ AI: WorkersAi }>({
    configPath: path.join(import.meta.dirname, "wrangler.jsonc"),
    envFiles: [],
    persist: false,
  });
  // From here the binding cannot take a time limit: the test has its own.
  const ai: WorkersAi = {
    run: (name, input) =>
      (env.AI.run as (name: string, input: object) => Promise<unknown>)(name, input),
  };
  return { parser: createWorkersAiParser({ ai, model }), disconnect: dispose };
}

const percent = (value: number) => `${Math.round(value * 100)} %`;

it.each(MODELS)("%s reads real tickets well enough", async (model) => {
  const { parser, disconnect } = await connect(model);
  const today = new Date().toISOString().slice(0, 10);
  const tickets = await readTickets();
  expect(tickets.length, `photos in ${FOLDER}`).toBeGreaterThan(0);

  const scores: (Score | null)[] = [];
  const spent: TokenUsage[] = [];
  const waiting = [...tickets];
  async function work() {
    for (let ticket = waiting.shift(); ticket; ticket = waiting.shift()) {
      const { name, photos, expected } = ticket;
      try {
        const { receipt, usage } = await parser.read(photos, {
          currency: expected.currency,
          today,
        });
        const score = scoreReceipt(receipt, expected);
        scores.push(score);
        spent.push(usage);
        const { shop, date, total } = score;
        if (!shop || !date || !total || score.items < 1) {
          console.log(`${name}:`, { ...score, read: receipt, expected });
        }
      } catch (error) {
        if (!(error instanceof ReceiptParserError)) throw error;
        scores.push(null);
        console.log(`${name}: ${error.failure} (${error.detail})`);
      }
    }
  }
  await Promise.all(Array.from({ length: AT_ONCE }, work));
  await disconnect?.();

  const result = average(scores);
  const tokens = (kind: keyof TokenUsage) =>
    Math.round(spent.reduce((sum, usage) => sum + usage[kind], 0) / Math.max(1, spent.length));
  console.table({
    [model]: {
      tickets: tickets.length,
      total: percent(result.total),
      shop: percent(result.shop),
      date: percent(result.date),
      items: percent(result.items),
      "tokens in": tokens("inputTokens"),
      "tokens out": tokens("outputTokens"),
    },
  });
  for (const [field, goal] of Object.entries(GOALS)) {
    expect.soft(result[field as keyof typeof GOALS], field).toBeGreaterThanOrEqual(goal);
  }
});
