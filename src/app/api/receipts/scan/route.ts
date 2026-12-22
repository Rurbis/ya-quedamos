import { handleScan } from "@/lib/receipts/scan-handler";
import { getDatabase } from "@/lib/supabase/env";
import { readScanRoute } from "@/lib/worker/secret-routes";

// On Cloudflare the Worker answers before Next.js wakes up: src/lib/worker/secret-routes.ts.
// https://nextjs.org/docs/app/api-reference/file-conventions/route
export const POST = (request: Request) =>
  handleScan(request, readScanRoute(getDatabase(), process.env));
