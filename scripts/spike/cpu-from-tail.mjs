// Spike only (SPEC-foundation §5): reads the output of
// `npx wrangler tail ya-quedamos-dev --format json` and reports CPU time per path
// (p50 / p99 / max, in ms), how many invocations went over 8 ms (the spike target) and
// over 10 ms (the Free plan limit), plus each invocation outcome (ok, exceededCpu, ...).
//
// Usage: node scripts/spike/cpu-from-tail.mjs <tail-output-file>

import { readFileSync } from "node:fs";

const file = process.argv[2];
if (!file) {
  console.error("usage: cpu-from-tail.mjs <tail-output-file>");
  process.exit(1);
}

// The tail prints one JSON object per event, possibly pretty-printed over several lines.
function* jsonObjects(text) {
  let depth = 0;
  let start = -1;
  let inString = false;
  let escaped = false;
  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    if (inString) {
      if (escaped) escaped = false;
      else if (char === "\\") escaped = true;
      else if (char === '"') inString = false;
      continue;
    }
    if (char === '"') inString = true;
    else if (char === "{") {
      if (depth === 0) start = i;
      depth += 1;
    } else if (char === "}") {
      depth -= 1;
      if (depth === 0 && start >= 0) {
        try {
          yield JSON.parse(text.slice(start, i + 1));
        } catch {
          // Not an event (e.g. a log line with braces): skip it.
        }
        start = -1;
      }
    }
  }
}

function percentile(sorted, p) {
  if (sorted.length === 0) return null;
  return sorted[Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1)];
}

const byPath = new Map();
for (const event of jsonObjects(readFileSync(file, "utf8"))) {
  const url = event?.event?.request?.url;
  if (!url || typeof event.cpuTime !== "number") continue;
  const path = new URL(url).pathname;
  const entry = byPath.get(path) ?? { cpu: [], wall: [], outcomes: {} };
  entry.cpu.push(event.cpuTime);
  if (typeof event.wallTime === "number") entry.wall.push(event.wallTime);
  entry.outcomes[event.outcome] = (entry.outcomes[event.outcome] ?? 0) + 1;
  byPath.set(path, entry);
}

const report = [...byPath.entries()].map(([path, { cpu, wall, outcomes }]) => {
  const sortedCpu = [...cpu].sort((a, b) => a - b);
  const sortedWall = [...wall].sort((a, b) => a - b);
  return {
    path,
    invocations: cpu.length,
    cpuMs: {
      p50: percentile(sortedCpu, 50),
      p99: percentile(sortedCpu, 99),
      max: sortedCpu.at(-1),
      over8: cpu.filter((ms) => ms > 8).length,
      over10: cpu.filter((ms) => ms > 10).length,
    },
    wallMs: { p50: percentile(sortedWall, 50), p99: percentile(sortedWall, 99) },
    outcomes,
  };
});
console.log(JSON.stringify(report, null, 2));
