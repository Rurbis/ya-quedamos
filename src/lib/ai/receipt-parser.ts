import type { Receipt } from "@/lib/receipts/receipt";

/*
 * Whoever reads the photos of the tickets. The rest of the app only knows this, so changing the AI means
 * writing another file like workers-ai.ts.
 */

/** Why a ticket could not be read. The same words that finish_receipt_scan() of the database takes. */
export type ReceiptFailure =
  /** Too many requests, or it took too long: it may work in a moment. */
  | "busy"
  /** It answered something that is not a ticket as we asked for it. */
  | "bad_answer"
  /** Nobody can read until there is credit again, or free use. */
  | "out_of_credit"
  /** Nobody can read until the author fixes the model or its key. */
  | "misconfigured";

/** What a reading cost. */
export type TokenUsage = Readonly<{ inputTokens: number; outputTokens: number }>;

export class ReceiptParserError extends Error {
  constructor(
    readonly failure: ReceiptFailure,
    /** For the log: a code of the provider, never what the ticket said. */
    readonly detail: string,
    readonly usage?: TokenUsage,
  ) {
    super(failure);
    this.name = "ReceiptParserError";
  }
}

export interface ReceiptParser {
  readonly model: string;
  /** Reads a ticket in one or more JPEGs, from top to bottom. Throws ReceiptParserError. */
  read(
    photos: readonly Uint8Array[],
    context: { currency: string; today: string },
  ): Promise<{ receipt: Receipt; usage: TokenUsage }>;
}
