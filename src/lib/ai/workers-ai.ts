import * as z from "zod/mini";
import { compareWithTotal, type Receipt } from "@/lib/receipts/receipt";
import {
  ReceiptParserError,
  type ReceiptFailure,
  type ReceiptParser,
  type TokenUsage,
} from "./receipt-parser";
import {
  INSTRUCTIONS,
  MAX_OUTPUT_TOKENS,
  RESPONSE_SCHEMA,
  TIMEOUT_MS,
  askAgain,
  askFor,
  parseReceipt,
} from "./receipt-prompt";

/*
 * Reads tickets with a model that Cloudflare runs, through the binding `AI` of the Worker (ADR-0005). It
 * takes no key and costs nothing up to 10,000 neurons a day; after that it refuses until the next day.
 * https://developers.cloudflare.com/workers-ai/configuration/bindings/
 *
 * Cloudflare neither keeps the photo nor trains with it, as long as the request does not go through AI
 * Gateway with logs: https://developers.cloudflare.com/workers-ai/platform/data-usage/
 */

/** What this needs from the binding. */
export type WorkersAi = {
  run(model: string, input: object, options: { signal: AbortSignal }): Promise<unknown>;
};

const answerSchema = z.object({
  choices: z.array(
    z.object({
      finish_reason: z.string(),
      message: z.object({ content: z.nullable(z.string()) }),
    }),
  ),
  usage: z.optional(z.object({ prompt_tokens: z.number(), completion_tokens: z.number() })),
});

/** https://developers.cloudflare.com/workers-ai/platform/errors/ */
const FAILURES: ReadonlyMap<string, ReceiptFailure> = new Map<string, ReceiptFailure>([
  // The free neurons of the day. The page says 3036, and the service has also answered 4006.
  ["3036", "out_of_credit"],
  ["4006", "out_of_credit"],
  // The model is gone, or this account cannot use it.
  ["3023", "misconfigured"],
  ["3041", "misconfigured"],
  ["3042", "misconfigured"],
  ["5007", "misconfigured"],
  ["5016", "misconfigured"],
  ["5018", "misconfigured"],
  ["5028", "misconfigured"],
  ["5035", "misconfigured"],
  // Only this photo, or this answer: it must not stop everybody else.
  ["3003", "bad_answer"],
  ["3006", "bad_answer"],
  ["5004", "bad_answer"],
  ["5024", "bad_answer"],
  // These two are not in the page: a photo that cannot be opened, and what the model itself refuses.
  ["8006", "bad_answer"],
  ["8007", "bad_answer"],
]);

/** The binding only says what happened in the message: "3040: Capacity temporarily exceeded". */
function explain(cause: unknown): ReceiptParserError {
  const message = cause instanceof Error ? cause.message : "";
  const code = /\b(\d{4}): /.exec(message)?.[1];
  // No code when it took too long or the connection failed. A full service may answer in a moment.
  if (!code) return new ReceiptParserError("busy", cause instanceof Error ? cause.name : "unknown");
  return new ReceiptParserError(FAILURES.get(code) ?? "busy", code);
}

/**
 * Most tickets are read in less than this. Now and then one gets stuck for half a minute, and asking
 * again takes three seconds.
 */
export const SECOND_TRY_MS = 12_000;
/** The second look only improves what was already read: nobody waits long for it. */
export const SECOND_LOOK_MS = 15_000;
/** A full service may have room in a moment. */
const FULL_MS = 1_000;

const wait = (ms: number) =>
  new Promise<null>((resolve) => {
    setTimeout(resolve, ms, null);
  });

/** Without credit, without model or with a bad photo, asking again would end the same. */
async function waitIfBusy(cause: unknown): Promise<null> {
  if (!(cause instanceof ReceiptParserError) || cause.failure !== "busy") throw cause;
  return wait(FULL_MS);
}

/** The first of two tries that answers. When neither does, why the second one failed. */
async function tryTwice<Answer extends object>(ask: () => Promise<Answer>): Promise<Answer> {
  const first = ask();
  const early = await Promise.race([first.catch(waitIfBusy), wait(SECOND_TRY_MS)]);
  if (early) return early;
  const second = ask();
  // The first one is still in the race: a long ticket may be about to end.
  return Promise.any([first, second]).catch(() => second);
}

type Reading = { receipt: Receipt; usage: TokenUsage };

function readAnswer(body: unknown): Reading {
  const answer = answerSchema.safeParse(body);
  const [choice] = answer.data?.choices ?? [];
  if (!answer.success || !choice) throw new ReceiptParserError("bad_answer", "unknown response");

  const usage: TokenUsage = {
    inputTokens: answer.data.usage?.prompt_tokens ?? 0,
    outputTokens: answer.data.usage?.completion_tokens ?? 0,
  };
  if (choice.finish_reason !== "stop") {
    throw new ReceiptParserError("bad_answer", choice.finish_reason, usage);
  }
  return parseReceipt(choice.message.content ?? "", usage);
}

export function createWorkersAiParser({
  ai,
  model,
}: {
  ai: WorkersAi;
  model: string;
}): ReceiptParser {
  return {
    model,
    async read(photos, context) {
      const question = [
        { role: "system", content: INSTRUCTIONS },
        {
          role: "user",
          content: [
            { type: "text", text: askFor(context) },
            ...photos.map((photo) => {
              const url = `data:image/jpeg;base64,${Buffer.from(photo).toString("base64")}`;
              return { type: "image_url", image_url: { url } };
            }),
          ],
        },
      ];
      const settings = {
        // https://developers.cloudflare.com/workers-ai/features/json-mode/
        response_format: { type: "json_schema", json_schema: RESPONSE_SCHEMA },
        // Copying what a ticket says takes no thinking, and thinking takes most of the neurons.
        chat_template_kwargs: { enable_thinking: false },
        temperature: 0,
        max_tokens: MAX_OUTPUT_TOKENS,
      };
      const done = new AbortController();
      const signal = AbortSignal.any([AbortSignal.timeout(TIMEOUT_MS), done.signal]);
      const ask = async (messages: object[]) => {
        let body: unknown;
        try {
          body = await ai.run(model, { messages, ...settings }, { signal });
        } catch (cause) {
          throw explain(cause);
        }
        return readAnswer(body);
      };

      /** What it wrote does not add up: it may find why by itself. Otherwise, the first reading stays. */
      async function lookAgain(first: Reading, sums: { sum: number; total: number }) {
        const messages = [
          ...question,
          { role: "assistant", content: JSON.stringify(first.receipt) },
          { role: "user", content: askAgain(sums) },
        ];
        const second = await Promise.race([ask(messages).catch(() => null), wait(SECOND_LOOK_MS)]);
        if (!second) return first;
        return {
          receipt:
            compareWithTotal(second.receipt)?.isOff === false ? second.receipt : first.receipt,
          usage: {
            inputTokens: first.usage.inputTokens + second.usage.inputTokens,
            outputTokens: first.usage.outputTokens + second.usage.outputTokens,
          },
        };
      }

      try {
        const first = await tryTwice(() => ask(question));
        const sums = compareWithTotal(first.receipt);
        return sums?.isOff ? await lookAgain(first, sums) : first;
      } finally {
        // Whichever is still trying.
        done.abort();
      }
    },
  };
}

/** Another server instead of the binding, for the tests: they never reach the real one. */
export const workersAiAt = (url: string): WorkersAi => ({
  async run(model, input, { signal }) {
    const response = await fetch(`${url}/${model}`, {
      method: "POST",
      body: JSON.stringify(input),
      signal,
    });
    if (!response.ok) throw new Error(await response.text());
    return response.json();
  },
});
