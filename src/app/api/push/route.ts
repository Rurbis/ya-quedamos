import { handlePushRequest } from "@/lib/push/push-handler";
import { getDatabase } from "@/lib/supabase/env";
import { readPushRoute } from "@/lib/worker/secret-routes";

// On Cloudflare the Worker answers before Next.js wakes up: src/lib/worker/secret-routes.ts.
// https://nextjs.org/docs/app/api-reference/file-conventions/route
export const POST = (request: Request) =>
  handlePushRequest(
    request,
    readPushRoute(getDatabase(), {
      ...process.env,
      VAPID_PUBLIC_KEY: process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY,
    }),
  );
