import { defineCloudflareConfig } from "@opennextjs/cloudflare";

// No overrides yet: SSR routes work without a cache config
// (https://opennext.js.org/cloudflare/caching). R2 incremental cache is evaluated in the spike.
export default defineCloudflareConfig();
