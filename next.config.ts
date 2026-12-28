import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";
import type { NextConfig } from "next";
import { TURNSTILE_ORIGIN } from "./src/lib/security/page-scripts";

const supabase = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
/** React needs eval() in development, never in what is published. */
const forDevelopment = process.env.NODE_ENV === "development" ? " 'unsafe-eval'" : "";

/*
 * What the browser may do in our pages (SPEC-identity §4). A header cannot know the inline scripts of
 * each page, so here they are all allowed; each page then narrows them down to its own (ADR-0004).
 * When there are two policies, the browser applies both.
 */
const contentSecurityPolicy = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline' ${TURNSTILE_ORIGIN}${forDevelopment}`,
  // React writes styles in the elements: they cannot run anything.
  "style-src 'self' 'unsafe-inline'",
  "worker-src 'self'",
  `connect-src 'self' ${supabase} ${supabase.replace(/^http/, "ws")}`,
  `frame-src ${TURNSTILE_ORIGIN}`,
  `img-src 'self' blob: data: ${supabase}`,
  "font-src 'self'",
  "manifest-src 'self'",
  "media-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
]
  .map((directive) => directive.trim())
  .join("; ");

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Every Plan is the same prerendered page: the browser reads which one from the address, which stays
  // as it was (ADR-0001). See src/lib/plans/plan-path.ts.
  rewrites: async () => [
    {
      source: "/planes/:plan([0-9a-fA-F]{8}-[0-9a-fA-F-]{27})/:screen*",
      destination: "/planes/plan/:screen*",
    },
    // The same for the links to join a Plan: src/lib/invitations/invite-link.ts.
    { source: "/unirse/:token", destination: "/unirse" },
    // And for the link of each person: src/lib/friends/friend-link.ts.
    { source: "/amigo/:code", destination: "/amigo" },
  ],
  // Files in /_next/static and public/ skip this on Cloudflare: public/_headers covers those.
  headers: async () => [
    {
      source: "/:path*",
      headers: [
        { key: "Content-Security-Policy", value: contentSecurityPolicy },
        { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "X-Frame-Options", value: "DENY" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
        {
          key: "Permissions-Policy",
          value: "camera=(), geolocation=(), microphone=(), payment=(), usb=()",
        },
      ],
    },
  ],
};

export default nextConfig;

// Gives `next dev` access to the Cloudflare bindings defined in wrangler.jsonc, but for the AI: it needs
// somebody signed in to Cloudflare.
// Source: https://opennext.js.org/cloudflare/get-started (step 5)
void initOpenNextCloudflareForDev({ remoteBindings: false });
