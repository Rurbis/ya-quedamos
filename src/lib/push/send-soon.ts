import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { VAPID_PUBLIC_KEY } from "./device.ts";

/**
 * After an action that leaves notices: asks the Worker to send their pushes now (SPEC-notifications §6).
 * Nothing waits for it and nothing fails if it does not go: the next request or the daily task sends
 * what is left. Without the app's VAPID key there is no push, and nothing is asked.
 */
export function sendPushesSoon(client: SupabaseClient<Database>, publicKey = VAPID_PUBLIC_KEY) {
  if (!publicKey) return;
  const ask = async () => {
    const { data } = await client.auth.getSession();
    const token = data.session?.access_token;
    if (!token) return;
    // keepalive: it goes out even if the person leaves the screen right after.
    await fetch("/api/push", {
      method: "POST",
      keepalive: true,
      headers: { Authorization: `Bearer ${token}` },
    });
  };
  ask().catch(() => undefined);
}
