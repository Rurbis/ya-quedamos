import { describe, expect, it } from "vitest";
import * as z from "zod/mini";
import { receiptSchema } from "@/lib/receipts/receipt";
import {
  INSTRUCTIONS,
  MAX_OUTPUT_TOKENS,
  RESPONSE_SCHEMA,
  TIMEOUT_MS,
  askAgain,
} from "./receipt-prompt";

type Part = Readonly<{
  type?: unknown;
  enum?: unknown;
  format?: unknown;
  maxLength?: number;
  maxItems?: number;
  items?: Part;
  properties?: Readonly<Record<string, Part>>;
}>;

/** Where the AI could go on writing until the time is over. */
function endless(part: Part, name = "receipt"): string[] {
  const inside = [
    ...Object.entries(part.properties ?? {}).flatMap(([key, value]) => endless(value, key)),
    ...(part.items ? endless(part.items, `each of ${name}`) : []),
  ];
  const types = [part.type].flat();
  const hasNoEnd =
    (types.includes("array") && !part.maxItems) ||
    (types.includes("string") && !part.enum && !part.format && !part.maxLength);
  return hasNoEnd ? [name, ...inside] : inside;
}

describe("MAX_OUTPUT_TOKENS", () => {
  it("is over before the time is, and enough for a ticket of a hundred items", () => {
    // Measured in Workers AI: about 80 tokens a second, 24 for each item and 80 for the rest.
    expect(MAX_OUTPUT_TOKENS / 80).toBeLessThan(TIMEOUT_MS / 1000);
    expect(MAX_OUTPUT_TOKENS).toBeGreaterThan(100 * 24 + 80);
  });
});

// The AI is not there to be asked: this only keeps what a real ticket taught from being lost.
describe("what the AI is told", () => {
  it("knows the discounts of a shop, and which of the totals was paid", () => {
    expect(INSTRUCTIONS).toMatch(/negative amount, never as something that was bought/);
    expect(INSTRUCTIONS).toMatch(/more than one, the last one, after the discounts/);
    expect(askAgain({ sum: 90.5, total: 120.5 })).toMatch(
      /difference of 30\.00\..*last line that says TOTAL, after the discounts/,
    );
  });
});

describe("RESPONSE_SCHEMA", () => {
  it("asks for exactly what the app understands", () => {
    const ours = z.toJSONSchema(receiptSchema);
    expect(Object.keys(RESPONSE_SCHEMA.properties)).toEqual(Object.keys(ours.properties ?? {}));
    expect(RESPONSE_SCHEMA.required).toEqual(ours.required);
    const { properties } = RESPONSE_SCHEMA;
    expect(ours.properties).toMatchObject({
      category: { enum: [...properties.category.enum] },
      doubtful: { items: { enum: [...properties.doubtful.items.enum] } },
      items: { items: { required: properties.items.items.required } },
    });
  });

  // It once wrote "shop","shop","shop"… in `doubtful` until the time was over, with the ticket well read.
  it("puts an end to everything that the AI could repeat", () => {
    expect(endless({ type: "object", properties: { a: { type: "string" } } })).toEqual(["a"]);
    expect(endless(RESPONSE_SCHEMA)).toEqual([]);
    expect(RESPONSE_SCHEMA.properties.doubtful.maxItems).toBe(
      RESPONSE_SCHEMA.properties.doubtful.items.enum.length,
    );
  });
});
