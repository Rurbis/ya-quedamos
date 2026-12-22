import { createGeminiParser } from "@/lib/ai/gemini";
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

/** Stable, and the one Google recommends to read documents at this price (SPEC-receipts §3). */
const DEFAULT_MODEL = "gemini-3.5-flash-lite";

const filled = (value: unknown): value is string => typeof value === "string" && value !== "";

/** Null while there are no keys: everything works but reading (SPEC-receipts §3). */
export function readScanRoute(database: Database, env: Environment): ScanSettings | null {
  const { GEMINI_API_KEY, SUPABASE_SECRET_KEY, RECEIPT_MODEL, GEMINI_API_URL } = env;
  if (!filled(GEMINI_API_KEY) || !filled(SUPABASE_SECRET_KEY)) return null;
  return {
    // The email to the author when the AI runs out of credit or its key stops working.
    alertEmail: readAlertEmailSettings({ ...env, ...database }),
    supabaseUrl: database.SUPABASE_URL,
    publishableKey: database.SUPABASE_PUBLISHABLE_KEY,
    secretKey: SUPABASE_SECRET_KEY,
    parser: createGeminiParser({
      apiKey: GEMINI_API_KEY,
      model: filled(RECEIPT_MODEL) ? RECEIPT_MODEL : DEFAULT_MODEL,
      // Only the tests change it.
      url: filled(GEMINI_API_URL) ? GEMINI_API_URL : undefined,
    }),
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
