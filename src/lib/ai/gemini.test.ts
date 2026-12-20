import { afterEach, describe, expect, it, vi } from "vitest";
import * as z from "zod/mini";
import { receiptSchema, type Receipt } from "@/lib/receipts/receipt";
import { RESPONSE_SCHEMA, createGeminiParser } from "./gemini";
import { ReceiptParserError } from "./receipt-parser";

const RECEIPT: Receipt = {
  is_receipt: true,
  shop: "Tacos Don Beto",
  date: "2026-12-18",
  currency: "MXN",
  items: [{ name: "Tacos al pastor", quantity: 3, amount: 75 }],
  tax_added: 0,
  tip: 0,
  discount: 0,
  total: 75,
  category: "food",
  doubtful: [],
};

const completed = (text: string) => ({
  status: "completed",
  steps: [
    { type: "thought", summary: [{ type: "text", text: "Hmm" }] },
    { type: "model_output", content: [{ type: "text", text }] },
  ],
  usage: { total_input_tokens: 1500, total_output_tokens: 300, total_thought_tokens: 20 },
});

const reply = (body: unknown, status = 200) => Response.json(body, { status });

afterEach(() => vi.unstubAllGlobals());

function setUp(answer: () => Response | Promise<Response>) {
  const ask = vi.fn<typeof fetch>(async () => answer());
  vi.stubGlobal("fetch", ask);
  const parser = createGeminiParser({ apiKey: "a-key", model: "gemini-test" });
  const read = () =>
    parser.read(new Uint8Array([0xff, 0xd8, 0xff]), { currency: "MXN", today: "2026-12-19" });
  return { ask, read };
}

async function failureWhen(answer: () => Response | Promise<Response>) {
  const error: unknown = await setUp(answer)
    .read()
    .catch((cause: unknown) => cause);
  if (!(error instanceof ReceiptParserError)) throw new Error("It did not fail as expected");
  return error;
}

describe("what it asks for", () => {
  it("sends the photo, the currency and the day, and asks Google to keep nothing", async () => {
    const { ask, read } = setUp(() => reply(completed(JSON.stringify(RECEIPT))));
    await read();

    const [url, init] = ask.mock.calls[0] ?? [];
    expect(url).toBe("https://generativelanguage.googleapis.com/v1beta/interactions");
    expect(new Headers(init?.headers).get("x-goog-api-key")).toBe("a-key");
    const body: unknown = JSON.parse(String(init?.body));
    expect(body).toMatchObject({
      model: "gemini-test",
      store: false,
      input: [
        { type: "text", text: expect.stringMatching(/2026-12-19.*MXN/) },
        { type: "image", data: "/9j/", mime_type: "image/jpeg" },
      ],
    });
  });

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

describe("what it answers", () => {
  it("returns what the ticket says and what reading it cost", async () => {
    const { read } = setUp(() => reply(completed(JSON.stringify(RECEIPT))));
    expect(await read()).toEqual({
      receipt: RECEIPT,
      usage: { inputTokens: 1500, outputTokens: 320 },
    });
  });

  it("works without the cost", async () => {
    const { read } = setUp(() =>
      reply({ ...completed(JSON.stringify(RECEIPT)), usage: undefined }),
    );
    expect((await read()).usage).toEqual({ inputTokens: 0, outputTokens: 0 });
  });

  it("refuses what is not a ticket as it was asked for, and still says what it cost", async () => {
    const usage = { inputTokens: 1500, outputTokens: 320 };
    for (const text of ['{"is_receipt": tr', "", JSON.stringify({ ...RECEIPT, total: "75" })]) {
      expect(await failureWhen(() => reply(completed(text)))).toMatchObject({
        failure: "bad_answer",
        usage,
      });
    }
    expect(
      await failureWhen(() => reply({ ...completed("{}"), status: "incomplete" })),
    ).toMatchObject({ failure: "bad_answer", detail: "incomplete", usage });
    expect(await failureWhen(() => reply({ hello: "world" }))).toMatchObject({
      failure: "bad_answer",
    });
    expect(await failureWhen(() => reply({ status: "failed" }))).toMatchObject({
      failure: "bad_answer",
    });
  });
});

describe("why it fails", () => {
  const refusal = (status: number, code: string, message = "No") =>
    failureWhen(() => reply({ error: { code, message } }, status));

  it("tells the credit, the settings, a busy moment and a bad photo apart", async () => {
    expect((await refusal(402, "payment_required")).failure).toBe("out_of_credit");
    expect((await refusal(429, "quota_exceeded")).failure).toBe("out_of_credit");
    expect((await refusal(400, "failed_precondition")).failure).toBe("out_of_credit");

    expect((await refusal(401, "authentication")).failure).toBe("misconfigured");
    expect((await refusal(403, "permission_denied")).failure).toBe("misconfigured");
    expect((await refusal(404, "not_found")).failure).toBe("misconfigured");
    expect((await refusal(400, "invalid_request", "API key not valid.")).failure).toBe(
      "misconfigured",
    );

    expect((await refusal(429, "rate_limit_exceeded")).failure).toBe("busy");
    expect((await refusal(500, "api_error")).failure).toBe("busy");
    expect((await refusal(503, "service_unavailable")).failure).toBe("busy");

    // Only this ticket: it must not stop everybody else.
    expect((await refusal(400, "safety")).failure).toBe("bad_answer");
    expect((await refusal(400, "invalid_request", "Image too large")).failure).toBe("bad_answer");
  });

  it("keeps the code for the log, and never the message", async () => {
    const error = await refusal(503, "service_unavailable", "Something about the ticket");
    expect(error.detail).toBe("503 service_unavailable");
    expect((await failureWhen(() => new Response("<html>", { status: 502 }))).detail).toBe("502");
  });

  it("takes a lost connection, a long wait or half an answer as a busy moment", async () => {
    expect(
      await failureWhen(() => Promise.reject(new DOMException("Too long", "TimeoutError"))),
    ).toMatchObject({ failure: "busy", detail: "TimeoutError" });
    expect(await failureWhen(() => new Response('{"status": "comp'))).toMatchObject({
      failure: "busy",
    });
  });
});
