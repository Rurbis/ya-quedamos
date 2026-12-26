import { describe, expect, it } from "vitest";
import * as z from "zod/mini";
import { receiptSchema } from "@/lib/receipts/receipt";
import { RESPONSE_SCHEMA } from "./receipt-prompt";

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
});
