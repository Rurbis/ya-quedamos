import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {};

export default nextConfig;

// Gives `next dev` access to the Cloudflare bindings defined in wrangler.jsonc.
// Source: https://opennext.js.org/cloudflare/get-started (step 5)
initOpenNextCloudflareForDev();
