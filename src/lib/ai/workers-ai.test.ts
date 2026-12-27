import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Receipt } from "@/lib/receipts/receipt";
import { ReceiptParserError } from "./receipt-parser";
import { RESPONSE_SCHEMA } from "./receipt-prompt";
import {
  SECOND_LOOK_MS,
  SECOND_TRY_MS,
  createWorkersAiParser,
  workersAiAt,
  type WorkersAi,
} from "./workers-ai";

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
const USAGE = { inputTokens: 811, outputTokens: 220 };

const answer = (content: string | null, finish_reason = "stop") => ({
  id: "x",
  choices: [{ index: 0, finish_reason, message: { role: "assistant", content } }],
  usage: { prompt_tokens: 811, completion_tokens: 220, total_tokens: 1031, neurons: 13.4 },
});

function setUp(reply: () => Promise<unknown>) {
  const run = vi.fn<WorkersAi["run"]>(reply);
  const parser = createWorkersAiParser({ ai: { run }, model: "@cf/test/model" });
  const read = () =>
    parser.read([new Uint8Array([0xff, 0xd8, 0xff]), new Uint8Array([0xff, 0xd8, 0xfe])], {
      currency: "MXN",
      today: "2026-12-19",
    });
  return { run, read };
}

async function failureOf(read: () => Promise<unknown>) {
  const failed = read().catch((cause: unknown) => cause);
  // A busy moment is worth another try, which waits a little.
  await vi.advanceTimersByTimeAsync(SECOND_TRY_MS);
  const error: unknown = await failed;
  if (!(error instanceof ReceiptParserError)) throw new Error("It did not fail as expected");
  return error;
}

const failureWhen = (reply: () => Promise<unknown>) => failureOf(setUp(reply).read);

/** The way the binding refuses: only the message says why. */
const refusal = (message: string) =>
  failureWhen(() => Promise.reject(Object.assign(new Error(message), { name: "AiError" })));

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("what it asks for", () => {
  it("sends the parts of the photo in order, the currency and the day, and the shape of the answer", async () => {
    const { run, read } = setUp(async () => answer(JSON.stringify(RECEIPT)));
    await read();

    const [model, input, options] = run.mock.calls[0] ?? [];
    expect(model).toBe("@cf/test/model");
    expect(input).toMatchObject({
      messages: [
        { role: "system", content: expect.stringContaining("copy what they say as JSON") },
        {
          role: "user",
          content: [
            { type: "text", text: expect.stringMatching(/2026-12-19.*MXN/) },
            { type: "image_url", image_url: { url: "data:image/jpeg;base64,/9j/" } },
            { type: "image_url", image_url: { url: "data:image/jpeg;base64,/9j+" } },
          ],
        },
      ],
      response_format: { type: "json_schema", json_schema: RESPONSE_SCHEMA },
      chat_template_kwargs: { enable_thinking: false },
    });
    expect(options?.signal).toBeInstanceOf(AbortSignal);
  });
});

describe("what it answers", () => {
  it("returns what the ticket says and what reading it cost", async () => {
    const { read } = setUp(async () => answer(JSON.stringify(RECEIPT)));
    expect(await read()).toEqual({ receipt: RECEIPT, usage: USAGE });
  });

  it("works without the cost", async () => {
    const { read } = setUp(async () => ({
      ...answer(JSON.stringify(RECEIPT)),
      usage: undefined,
    }));
    expect((await read()).usage).toEqual({ inputTokens: 0, outputTokens: 0 });
  });

  it("refuses what is not a ticket as it was asked for, and still says what it cost", async () => {
    for (const text of ['{"is_receipt": tr', "", JSON.stringify({ ...RECEIPT, total: "75" })]) {
      expect(await failureWhen(async () => answer(text))).toMatchObject({
        failure: "bad_answer",
        usage: USAGE,
      });
    }
    expect(await failureWhen(async () => answer(null))).toMatchObject({ failure: "bad_answer" });
    expect(await failureWhen(async () => answer("{", "length"))).toMatchObject({
      failure: "bad_answer",
      detail: "length",
      usage: USAGE,
    });
    for (const body of [{ hello: "world" }, { choices: [] }, null]) {
      expect(await failureWhen(async () => body)).toMatchObject({
        failure: "bad_answer",
        detail: "unknown response",
      });
    }
  });
});

describe("why it fails", () => {
  it("tells the free neurons, the model, a busy moment and a bad photo apart", async () => {
    const used = "you have used up your daily free allocation of 10,000 neurons";
    expect((await refusal(`3036: ${used}`)).failure).toBe("out_of_credit");
    expect((await refusal(`4006: ${used}`)).failure).toBe("out_of_credit");

    expect((await refusal("5007: No such model @cf/x or task")).failure).toBe("misconfigured");
    expect((await refusal("5028: @cf/x was deprecated on 2027-01-01")).failure).toBe(
      "misconfigured",
    );
    expect((await refusal("5035: This model requires a Workers Paid plan")).failure).toBe(
      "misconfigured",
    );

    expect((await refusal("3040: Capacity temporarily exceeded")).failure).toBe("busy");
    expect((await refusal("3007: Request timeout")).failure).toBe("busy");
    expect((await refusal("9999: Something new")).failure).toBe("busy");

    // Only this ticket: it must not stop everybody else.
    expect((await refusal("8006: Invalid data for image - corrupt image data")).failure).toBe(
      "bad_answer",
    );
    expect((await refusal("5024: JSON Mode couldn't be met")).failure).toBe("bad_answer");
  });

  it("keeps the code for the log, and never the message", async () => {
    expect((await refusal("InferenceUpstreamError: 3040: Something about 1234")).detail).toBe(
      "3040",
    );
  });

  it("takes a lost connection or a long wait as a busy moment", async () => {
    expect(
      await failureWhen(() => Promise.reject(new DOMException("Too long", "TimeoutError"))),
    ).toMatchObject({ failure: "busy", detail: "TimeoutError" });
    expect(await failureWhen(() => Promise.reject("?"))).toMatchObject({
      failure: "busy",
      detail: "unknown",
    });
  });
});

describe("the second try", () => {
  const read = answer(JSON.stringify(RECEIPT));
  const never = () => new Promise<never>(() => {});
  const full = () => Promise.reject(new Error("3040: Capacity temporarily exceeded"));

  /** Answers the first time with the first of these, and so on. */
  function setUpTurns(...turns: (() => Promise<unknown>)[]) {
    const reply = vi.fn<() => Promise<unknown>>();
    for (const turn of turns) reply.mockImplementationOnce(turn);
    return setUp(reply);
  }

  it("is not needed when the first one answers soon", async () => {
    const { run, read: readTicket } = setUpTurns(async () => read);
    await readTicket();
    await vi.advanceTimersByTimeAsync(SECOND_TRY_MS);
    expect(run).toHaveBeenCalledTimes(1);
  });

  it("asks again when the first one is stuck, and drops it", async () => {
    const { run, read: readTicket } = setUpTurns(never, async () => read);
    const result = readTicket();
    await vi.advanceTimersByTimeAsync(SECOND_TRY_MS - 1);
    expect(run).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(await result).toEqual({ receipt: RECEIPT, usage: USAGE });
    expect(run).toHaveBeenCalledTimes(2);
    expect(run.mock.calls[0]?.[2].signal.aborted).toBe(true);
  });

  it("keeps waiting for a long ticket, which may still answer first", async () => {
    const slowly = () => new Promise((resolve) => setTimeout(resolve, SECOND_TRY_MS + 2_000, read));
    const { run, read: readTicket } = setUpTurns(slowly, never);
    const result = readTicket();
    await vi.advanceTimersByTimeAsync(SECOND_TRY_MS + 2_000);
    expect(await result).toEqual({ receipt: RECEIPT, usage: USAGE });
    expect(run).toHaveBeenCalledTimes(2);
  });

  it("asks again in a moment when the service is full", async () => {
    const { run, read: readTicket } = setUpTurns(full, async () => read);
    const result = readTicket();
    await vi.advanceTimersByTimeAsync(1_000);
    expect(await result).toEqual({ receipt: RECEIPT, usage: USAGE });
    expect(run).toHaveBeenCalledTimes(2);
  });

  it("gives up after two, with the last reason", async () => {
    const used = () => Promise.reject(new Error("3036: you have used up your free neurons"));
    const { run, read: readTicket } = setUpTurns(full, used);
    expect(await failureOf(readTicket)).toMatchObject({ failure: "out_of_credit" });
    expect(run).toHaveBeenCalledTimes(2);
  });

  it("does not insist when it would answer the same", async () => {
    for (const reason of ["3036: used up", "5007: No such model", "8006: corrupt image data"]) {
      const { run, read: readTicket } = setUp(() => Promise.reject(new Error(reason)));
      await failureOf(readTicket);
      expect(run).toHaveBeenCalledTimes(1);
    }
  });
});

describe("the second look", () => {
  // The AI took the taxes for the total, and left a line out.
  const wrong = { ...RECEIPT, items: [{ name: "Tacos", quantity: 2, amount: 50 }], total: 10.34 };
  const says = (receipt: Receipt) => async () => answer(JSON.stringify(receipt));
  const BOTH = { inputTokens: 1622, outputTokens: 440 };

  function setUpLooks(first: Receipt, second: () => Promise<unknown>) {
    const reply = vi.fn(second).mockImplementationOnce(says(first));
    return setUp(reply);
  }

  it("is not needed when the ticket adds up, nor without anything to compare", async () => {
    const empty = { ...RECEIPT, is_receipt: false, items: [], total: null };
    for (const receipt of [RECEIPT, { ...RECEIPT, total: null }, empty]) {
      const { run, read } = setUp(says(receipt));
      expect(await read()).toEqual({ receipt, usage: USAGE });
      expect(run).toHaveBeenCalledTimes(1);
    }
  });

  it("says what does not add up, with the same photos and what it had read", async () => {
    const { run, read } = setUpLooks(wrong, says(RECEIPT));
    expect(await read()).toEqual({ receipt: RECEIPT, usage: BOTH });

    const [first, second] = run.mock.calls.map(
      ([, input]) => (input as { messages: { role: string; content: string }[] }).messages,
    );
    expect(second?.slice(0, 2)).toEqual(first);
    expect(second?.slice(2)).toEqual([
      { role: "assistant", content: JSON.stringify(wrong) },
      { role: "user", content: expect.stringMatching(/up to 50\.00.*total is 10\.34.* 39\.66/) },
    ]);
  });

  it("keeps the first reading, with its warning, when the second one does not add up either", async () => {
    const other = { ...wrong, total: 99 };
    for (const second of [other, { ...RECEIPT, is_receipt: false, items: [], total: null }]) {
      const { read } = setUpLooks(wrong, says(second));
      expect(await read()).toEqual({ receipt: wrong, usage: BOTH });
    }
  });

  it("never loses what was already read", async () => {
    const full = () => Promise.reject(new Error("3036: you have used up your free neurons"));
    expect(await setUpLooks(wrong, full).read()).toEqual({ receipt: wrong, usage: USAGE });

    const { run, read } = setUpLooks(wrong, () => new Promise<never>(() => {}));
    const result = read();
    await vi.advanceTimersByTimeAsync(SECOND_LOOK_MS);
    expect(await result).toEqual({ receipt: wrong, usage: USAGE });
    expect(run).toHaveBeenCalledTimes(2);
    expect(run.mock.calls[1]?.[2].signal.aborted).toBe(true);
  });
});

describe("workersAiAt", () => {
  const options = { signal: new AbortController().signal };

  it("asks another server the same", async () => {
    const network = vi.fn<typeof fetch>(async () => Response.json({ choices: [] }));
    vi.stubGlobal("fetch", network);
    expect(await workersAiAt("http://fake").run("@cf/x", { a: 1 }, options)).toEqual({
      choices: [],
    });
    expect(network).toHaveBeenCalledWith("http://fake/@cf/x", {
      method: "POST",
      body: '{"a":1}',
      signal: options.signal,
    });
  });

  it("refuses with its message, like the binding", async () => {
    vi.stubGlobal("fetch", async () => new Response("3040: Full", { status: 429 }));
    await expect(workersAiAt("http://fake").run("@cf/x", {}, options)).rejects.toThrow(
      "3040: Full",
    );
  });
});
