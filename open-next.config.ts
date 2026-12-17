import { defineCloudflareConfig } from "@opennextjs/cloudflare";
import staticAssetsIncrementalCache from "@opennextjs/cloudflare/overrides/incremental-cache/static-assets-incremental-cache";

// Spike finding: without an incremental cache, prerendered pages are rendered again on
// every request (~20 ms CPU p50 on /spike/static). The static-assets cache serves the
// build-time HTML from Workers static assets, and cache interception answers those
// routes before Next.js boots. It is read-only, which fits: no ISR is planned.
// Source: https://opennext.js.org/cloudflare/caching
export default defineCloudflareConfig({
  incrementalCache: staticAssetsIncrementalCache,
  enableCacheInterception: true,
});
