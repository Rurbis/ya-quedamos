// Spike only (SPEC-foundation §5): sends N requests to each spike page and reports
// status codes, 1102 errors and client-side latency. CPU time comes from
// `wrangler tail` (see cpu-from-tail.mjs), not from here.
//
// Usage: node --env-file=.env.spike.local scripts/spike/load-test.mjs <baseUrl> [requests] [concurrency] [pauseMs]
// .env.spike.local (git-ignored) holds SPIKE_EMAIL and SPIKE_PASSWORD for the test user;
// without them only the static page is tested. pauseMs waits between requests of each
// worker: `wrangler tail` samples busy Workers, so a slow rate keeps every invocation.

const [baseUrl, countArg = "250", concurrencyArg = "4", pauseArg = "0"] = process.argv.slice(2);
if (!baseUrl) {
  console.error("usage: load-test.mjs <baseUrl> [requests] [concurrency] [pauseMs]");
  process.exit(1);
}
const count = Number(countArg);
const concurrency = Number(concurrencyArg);
const pauseMs = Number(pauseArg);
const pause = () => new Promise((resolve) => setTimeout(resolve, pauseMs));

async function login() {
  const { SPIKE_EMAIL: email, SPIKE_PASSWORD: password } = process.env;
  if (!email || !password) return null;
  const response = await fetch(new URL("/spike/login", baseUrl), {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  if (response.status !== 204) throw new Error(`login failed with HTTP ${response.status}`);
  // Keep only name=value of each Set-Cookie header.
  return response.headers
    .getSetCookie()
    .map((cookie) => cookie.split(";")[0])
    .join("; ");
}

function percentile(sorted, p) {
  if (sorted.length === 0) return null;
  return sorted[Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1)];
}

async function run(target) {
  const results = [];
  let next = 0;
  async function worker() {
    while (next < count) {
      next += 1;
      const started = performance.now();
      const response = await fetch(new URL(target.path, baseUrl), {
        headers: target.cookie ? { cookie: target.cookie } : {},
      });
      const body = await response.text();
      results.push({
        status: response.status,
        ms: performance.now() - started,
        ok: response.ok && target.check(body),
        exceeded: response.status >= 500 && /1102|exceeded/i.test(body),
      });
      if (pauseMs > 0) await pause();
    }
  }
  await Promise.all(Array.from({ length: concurrency }, worker));
  const latencies = results.map((r) => r.ms).sort((a, b) => a - b);
  const statuses = {};
  for (const r of results) statuses[r.status] = (statuses[r.status] ?? 0) + 1;
  return {
    path: target.path,
    requests: results.length,
    statuses,
    checksPassed: results.filter((r) => r.ok).length,
    errors1102: results.filter((r) => r.exceeded).length,
    latencyMs: {
      p50: Math.round(percentile(latencies, 50)),
      p99: Math.round(percentile(latencies, 99)),
    },
  };
}

const cookie = await login();
const targets = [
  { path: "/spike/static", check: (body) => body.includes("Las cuentas claras") },
  // Prerendered shell: the browser fetches the data later, so only the shell is checked.
  { path: "/spike/panel-client", check: (body) => body.includes("Cargando") },
];
if (cookie) {
  targets.push(
    {
      path: "/spike/panel",
      cookie,
      check: (body) => body.includes('data-spike="panel-authenticated"'),
    },
    { path: "/api/spike/expenses", cookie, check: (body) => JSON.parse(body).count === 100 },
  );
}

const report = [];
for (const target of targets) report.push(await run(target));
console.log(JSON.stringify({ baseUrl, at: new Date().toISOString(), report }, null, 2));
