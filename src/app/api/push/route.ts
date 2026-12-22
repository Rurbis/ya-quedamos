import { handlePushRequest } from "@/lib/push/push-handler";
import { readPushSettings } from "@/lib/push/send-pushes";
import { getSupabaseEnv } from "@/lib/supabase/env";

/** The only place that reads the keys for push. The private one is a secret of the Worker. */
function readSettings() {
  const { url, publishableKey } = getSupabaseEnv();
  return {
    supabaseUrl: url,
    publishableKey,
    push: readPushSettings({
      supabaseUrl: url,
      secretKey: process.env.SUPABASE_SECRET_KEY,
      publicKey: process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY,
      privateKey: process.env.VAPID_PRIVATE_KEY,
      // Only the tests set it: the fake push service.
      testOrigin: process.env.PUSH_TEST_ORIGIN,
    }),
  };
}

// https://nextjs.org/docs/app/api-reference/file-conventions/route
export const POST = (request: Request) => handlePushRequest(request, readSettings());
