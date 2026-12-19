import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";
import type { NextConfig } from "next";

const TURNSTILE = "https://challenges.cloudflare.com";
const supabase = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";

/*
 * What the browser may do in our pages (SPEC-identity §4). The strict list of scripts waits for the
 * launch module: it needs a way to allow Next.js's inline scripts in pages built ahead of time.
 */
const contentSecurityPolicy = [
  `connect-src 'self' ${supabase} ${supabase.replace(/^http/, "ws")}`,
  `frame-src ${TURNSTILE}`,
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

// Gives `next dev` access to the Cloudflare bindings defined in wrangler.jsonc.
// Source: https://opennext.js.org/cloudflare/get-started (step 5)
initOpenNextCloudflareForDev();
