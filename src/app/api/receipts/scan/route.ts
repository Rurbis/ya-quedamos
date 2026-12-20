import { createGeminiParser } from "@/lib/ai/gemini";
import { handleScan, type ScanSettings } from "@/lib/receipts/scan-handler";
import { getSupabaseEnv } from "@/lib/supabase/env";

/** Stable, and the one Google recommends to read documents at this price (SPEC-receipts §3). */
const DEFAULT_MODEL = "gemini-3.5-flash-lite";

/** The only place that reads the secret keys. They live in the Worker: see .dev.vars.example. */
function readSettings(): ScanSettings | null {
  const { GEMINI_API_KEY, SUPABASE_SECRET_KEY, RECEIPT_MODEL, GEMINI_API_URL } = process.env;
  if (!GEMINI_API_KEY || !SUPABASE_SECRET_KEY) return null;
  const { url, publishableKey } = getSupabaseEnv();
  return {
    supabaseUrl: url,
    publishableKey,
    secretKey: SUPABASE_SECRET_KEY,
    parser: createGeminiParser({
      apiKey: GEMINI_API_KEY,
      model: RECEIPT_MODEL || DEFAULT_MODEL,
      // Only the tests change it.
      url: GEMINI_API_URL || undefined,
    }),
  };
}

// https://nextjs.org/docs/app/api-reference/file-conventions/route
export const POST = (request: Request) => handleScan(request, readSettings());
