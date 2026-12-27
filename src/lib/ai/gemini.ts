import * as z from "zod/mini";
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
  askFor,
  parseReceipt,
} from "./receipt-prompt";

/*
 * Reads tickets with Gemini, through its Interactions API and without its library: it is one request, and
 * this way the Worker does not grow. The app does not use it now (ADR-0005): it is here to go back to it
 * with RECEIPT_MODEL, if Cloudflare stops being enough. The privacy notice has to say so first.
 * https://ai.google.dev/gemini-api/docs/interactions-overview
 */

const GEMINI_URL = "https://generativelanguage.googleapis.com";
/** The version of the API this was written for. */
const API_REVISION = "2026-05-20";

const interactionSchema = z.object({
  status: z.string(),
  steps: z.optional(
    z.array(
      z.object({
        type: z.string(),
        content: z.optional(z.array(z.object({ text: z.optional(z.string()) }))),
      }),
    ),
  ),
  usage: z.optional(
    z.object({
      total_input_tokens: z.optional(z.number()),
      total_output_tokens: z.optional(z.number()),
      total_thought_tokens: z.optional(z.number()),
    }),
  ),
});

const errorSchema = z.object({
  error: z.object({ code: z.optional(z.union([z.string(), z.number()])), message: z.string() }),
});

/** https://ai.google.dev/gemini-api/docs/api-errors */
function failureOf(status: number, code: string, message: string): ReceiptFailure {
  if (status === 402 || code === "payment_required" || code === "quota_exceeded") {
    return "out_of_credit";
  }
  // 400 too: the key is wrong, or the project has no billing where Google asks for it.
  if (status === 401 || status === 403 || status === 404 || /api key/i.test(message)) {
    return "misconfigured";
  }
  if (code === "failed_precondition") return "out_of_credit";
  if (status === 408 || status === 429 || status >= 500) return "busy";
  return "bad_answer";
}

async function explainRefusal(response: Response): Promise<ReceiptParserError> {
  const body = errorSchema.safeParse(await response.json().catch(() => null));
  const code = String(body.data?.error.code ?? "");
  const failure = failureOf(response.status, code, body.data?.error.message ?? "");
  return new ReceiptParserError(failure, `${response.status} ${code}`.trim());
}

function readInteraction(body: unknown) {
  const interaction = interactionSchema.safeParse(body);
  if (!interaction.success) throw new ReceiptParserError("bad_answer", "unknown response");

  const { status, steps = [], usage: spent } = interaction.data;
  const usage: TokenUsage = {
    inputTokens: spent?.total_input_tokens ?? 0,
    // Thinking is charged like writing.
    outputTokens: (spent?.total_output_tokens ?? 0) + (spent?.total_thought_tokens ?? 0),
  };
  if (status !== "completed") throw new ReceiptParserError("bad_answer", status, usage);

  const written = steps
    .filter(({ type }) => type === "model_output")
    .flatMap(({ content = [] }) => content.map((part) => part.text ?? ""))
    .join("");
  return parseReceipt(written, usage);
}

type GeminiOptions = { apiKey: string; model: string };

export function createGeminiParser({ apiKey, model }: GeminiOptions): ReceiptParser {
  return {
    model,
    async read(photos, context) {
      let response: Response;
      let body: unknown;
      try {
        response = await fetch(`${GEMINI_URL}/v1beta/interactions`, {
          method: "POST",
          headers: {
            "x-goog-api-key": apiKey,
            "Content-Type": "application/json",
            "Api-Revision": API_REVISION,
          },
          body: JSON.stringify({
            model,
            // Google keeps neither the photo nor the answer.
            store: false,
            system_instruction: INSTRUCTIONS,
            input: [
              { type: "text", text: askFor(context) },
              ...photos.map((photo) => ({
                type: "image",
                data: Buffer.from(photo).toString("base64"),
                mime_type: "image/jpeg",
                resolution: "high",
              })),
            ],
            response_format: {
              type: "text",
              mime_type: "application/json",
              schema: RESPONSE_SCHEMA,
            },
            generation_config: {
              thinking_level: "minimal",
              max_output_tokens: MAX_OUTPUT_TOKENS,
            },
          }),
          signal: AbortSignal.timeout(TIMEOUT_MS),
        });
        if (response.ok) body = await response.json();
      } catch (cause) {
        // It took too long, the connection failed or the answer was cut.
        throw new ReceiptParserError("busy", cause instanceof Error ? cause.name : "unknown");
      }
      if (!response.ok) throw await explainRefusal(response);
      return readInteraction(body);
    },
  };
}
