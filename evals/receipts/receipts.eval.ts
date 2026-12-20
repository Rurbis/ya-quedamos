import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { expect, it } from "vitest";
import { createGeminiParser } from "@/lib/ai/gemini";
import { ReceiptParserError, type TokenUsage } from "@/lib/ai/receipt-parser";
import { MAX_TICKET_BYTES, fitTicket } from "@/lib/receipts/ticket-photo";
import { average, expectedSchema, scoreReceipt, type ExpectedTicket, type Score } from "./score";

/*
 * Measures how well the AI reads real tickets (SPEC-receipts.md §7). It spends credit, so it is run by
 * hand: `npm run eval:receipts`. README.md, in this folder, says how.
 */

const FOLDER = path.resolve(process.env.RECEIPTS_DIR ?? "../tickets-reales");
const MODELS = (process.env.RECEIPT_MODELS ?? "gemini-3.5-flash-lite").split(",");
/** SPEC.md §20. */
const GOALS = { shop: 0.9, date: 0.9, total: 0.9, items: 0.8 };
const AT_ONCE = 4;

type Ticket = Readonly<{ name: string; photo: Uint8Array; expected: ExpectedTicket }>;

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

async function readTickets(): Promise<Ticket[]> {
  const files = await readdir(FOLDER);
  const photos = files.filter((file) => /\.(jpe?g|png|webp)$/i.test(file));
  return Promise.all(
    photos.map(async (file) => {
      const { name } = path.parse(file);
      const answer = await readFile(path.join(FOLDER, `${name}.json`), "utf8");
      return {
        name,
        photo: await shrink(path.join(FOLDER, file)),
        expected: expectedSchema.parse(JSON.parse(answer)),
      };
    }),
  );
}

const percent = (value: number) => `${Math.round(value * 100)} %`;

it.each(MODELS)("%s reads real tickets well enough", async (model) => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error("Write GEMINI_API_KEY in .env.local first");
  const parser = createGeminiParser({ apiKey, model, url: process.env.GEMINI_API_URL });
  const today = new Date().toISOString().slice(0, 10);
  const tickets = await readTickets();
  expect(tickets.length, `photos in ${FOLDER}`).toBeGreaterThan(0);

  const scores: (Score | null)[] = [];
  const spent: TokenUsage[] = [];
  const waiting = [...tickets];
  async function work() {
    for (let ticket = waiting.shift(); ticket; ticket = waiting.shift()) {
      const { name, photo, expected } = ticket;
      try {
        const { receipt, usage } = await parser.read(photo, { currency: expected.currency, today });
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
