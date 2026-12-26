import { createGeminiParser } from "@/lib/ai/gemini";
import type { ReceiptParser } from "@/lib/ai/receipt-parser";
import { createWorkersAiParser, workersAiAt, type WorkersAi } from "@/lib/ai/workers-ai";
import { readAlertEmailSettings } from "@/lib/platform/alert-email";
import { handlePushRequest, type PushRequestSettings } from "@/lib/push/push-handler";
import { readPushSettings } from "@/lib/push/send-pushes";
import { handleScan, type ScanSettings } from "@/lib/receipts/scan-handler";

/*
 * The two routes that use secret keys. On Cloudflare the Worker answers them itself (worker.js): waking
 * up Next.js for them took between 60 and 130 ms of processor, and the free plan has 10 ms (ADR-0001).
 * Everywhere else, `next start` and the tests, src/app/api answers with this same code.
 */

/** What the Worker, or the process, has in its environment. */
export type Environment = Readonly<Record<string, unknown>>;

/** Both are public: the browser has them too. */
export type Database = Readonly<{ SUPABASE_URL: string; SUPABASE_PUBLISHABLE_KEY: string }>;

/** Runs in Cloudflare, within its free neurons, and read best in our trial (ADR-0005). */
export const DEFAULT_MODEL = "@cf/google/gemma-4-26b-a4b-it";

const filled = (value: unknown): value is string => typeof value === "string" && value !== "";

const isWorkersAi = (value: unknown): value is WorkersAi =>
  typeof value === "object" && value !== null && "run" in value;

/** Who reads the tickets, by the name of the model: "@cf/…" is Cloudflare, anything else is Gemini. */
function readParser(env: Environment): ReceiptParser | null {
  const { AI, GEMINI_API_KEY, RECEIPT_MODEL, WORKERS_AI_URL } = env;
  const model = filled(RECEIPT_MODEL) ? RECEIPT_MODEL : DEFAULT_MODEL;
  if (!model.startsWith("@cf/")) {
    return filled(GEMINI_API_KEY) ? createGeminiParser({ apiKey: GEMINI_API_KEY, model }) : null;
  }
  // Only the tests have this address.
  const ai = filled(WORKERS_AI_URL) ? workersAiAt(WORKERS_AI_URL) : AI;
  return isWorkersAi(ai) ? createWorkersAiParser({ ai, model }) : null;
}

/** Null while something is missing: everything works but reading (SPEC-receipts §3). */
export function readScanRoute(database: Database, env: Environment): ScanSettings | null {
  const { SUPABASE_SECRET_KEY } = env;
  const parser = readParser(env);
  if (!parser || !filled(SUPABASE_SECRET_KEY)) return null;
  return {
    // The email to the author when the free neurons run out or the model stops working.
    alertEmail: readAlertEmailSettings({ ...env, ...database }),
    supabaseUrl: database.SUPABASE_URL,
    publishableKey: database.SUPABASE_PUBLISHABLE_KEY,
    secretKey: SUPABASE_SECRET_KEY,
    parser,
  };
}

export function readPushRoute(database: Database, env: Environment): PushRequestSettings {
  return {
    supabaseUrl: database.SUPABASE_URL,
    publishableKey: database.SUPABASE_PUBLISHABLE_KEY,
    push: readPushSettings({
      supabaseUrl: database.SUPABASE_URL,
      secretKey: env.SUPABASE_SECRET_KEY,
      publicKey: env.VAPID_PUBLIC_KEY,
      privateKey: env.VAPID_PRIVATE_KEY,
      // Only the tests set it: the fake push service.
      testOrigin: env.PUSH_TEST_ORIGIN,
    }),
  };
}

type Route = (request: Request, database: Database, env: Environment) => Promise<Response>;

const ROUTES: ReadonlyMap<string, Route> = new Map<string, Route>([
  ["/api/push", (request, db, env) => handlePushRequest(request, readPushRoute(db, env))],
  ["/api/receipts/scan", (request, db, env) => handleScan(request, readScanRoute(db, env))],
]);

/** The ones of next.config.ts that mean something in an answer that is not a page. */
function secure(response: Response): Response {
  response.headers.set("Strict-Transport-Security", "max-age=63072000; includeSubDomains");
  response.headers.set("X-Content-Type-Options", "nosniff");
  return response;
}

/** The answer of the Worker, or null when the request is for Next.js. */
export function answerSecretRoute(request: Request, env: Environment): Promise<Response> | null {
  if (request.method !== "POST") return null;
  const route = ROUTES.get(new URL(request.url).pathname);
  const { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } = env;
  if (!route || !filled(SUPABASE_URL) || !filled(SUPABASE_PUBLISHABLE_KEY)) return null;
  return route(request, { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY }, env).then(secure);
}
