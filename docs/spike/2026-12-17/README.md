# Spike results, December 17, 2026

Summaries of each measurement run against `https://ya-quedamos-dev.rurbis.workers.dev`.
`*-load.json` comes from `scripts/spike/load-test.mjs` (status codes, 1102 errors, latency seen
from Mexico). `*-cpu.json` comes from `scripts/spike/cpu-from-tail.mjs` over the
`wrangler tail` output (CPU and wall time per invocation, in ms). The tail samples busy
Workers, so each run keeps part of the invocations; the raw tail output is not kept here.

| Run | Deployed commit | What changed |
|---|---|---|
| 1 `static` | 6508eb2 | First deploy, no incremental cache |
| 2 `static2` | c544f17 | Prerendered pages served from the static-assets cache |
| 3 `full` | c544f17 | All routes, 2 requests at a time, no pause |
| 4 `slow` | c544f17 | All routes, one at a time with 250 ms pauses, 6 min after the deploy |
| 5 `final` | ccff0da | Adds the browser-rendered panel; started 70 s after the deploy |

The decision based on these numbers is in `docs/adr/0001-hosting-cloudflare-supabase.md`.
