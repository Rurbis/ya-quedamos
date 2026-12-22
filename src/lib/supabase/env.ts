/**
 * Reads the public Supabase settings shared by the browser and server clients.
 *
 * Next.js inlines NEXT_PUBLIC_* variables at build time only when they are read
 * with their full literal name, so do not turn these reads into a dynamic lookup.
 */
export function getSupabaseEnv(): { url: string; publishableKey: string } {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!url) {
    throw new Error("Missing NEXT_PUBLIC_SUPABASE_URL. Copy .env.example to .env.local.");
  }
  if (!publishableKey) {
    throw new Error(
      "Missing NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY. Copy .env.example to .env.local.",
    );
  }
  // A NEXT_PUBLIC_ value ends up in the browser bundle: never let a secret key get there.
  if (publishableKey.startsWith("sb_secret_")) {
    throw new Error(
      "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY holds a secret key. Use the publishable key.",
    );
  }
  return { url, publishableKey };
}

/** The same two, with the names they have in the Worker (src/lib/worker/secret-routes.ts). */
export function getDatabase() {
  const { url, publishableKey } = getSupabaseEnv();
  return { SUPABASE_URL: url, SUPABASE_PUBLISHABLE_KEY: publishableKey };
}
