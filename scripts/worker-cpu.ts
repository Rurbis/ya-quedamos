// How much CPU the published Worker spends on each screen: the free plan gives 10 ms per request
// (SPEC.md §7). It opens the screens, about five a second for a minute, and reads the time of each visit
// from `wrangler tail`, the way ADR-0001 measured it. Needs `npx wrangler login`.
//
// Usage: npm run cpu [seconds]
// https://developers.cloudflare.com/workers/observability/logs/real-time-logs/
import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { setTimeout as wait } from "node:timers/promises";

const WORKER = "ya-quedamos-dev";
const SITE = "https://ya-quedamos-dev.rurbis.workers.dev";
const LIMIT_MS = 10;
const SECONDS = Number(process.argv[2] ?? 60);
const PER_SECOND = 5;

/** Nobody else's visits are counted, nor anything about them kept. */
const VISITOR = `ya-quedamos-cpu/${randomUUID()}`;

const SCREENS: readonly { name: string; path: string; init?: RequestInit }[] = [
  { name: "/", path: "/" },
  { name: "/entrar", path: "/entrar" },
  { name: "/planes", path: "/planes" },
  { name: "/planes/plan", path: "/planes/plan" },
  { name: "/privacidad", path: "/privacidad" },
  { name: "/planes, from inside the app", path: "/planes", init: { headers: { RSC: "1" } } },
  { name: "POST /api/push, signed out", path: "/api/push", init: { method: "POST" } },
  {
    name: "POST /api/receipts/scan, signed out",
    path: "/api/receipts/scan",
    init: { method: "POST" },
  },
];

type Visit = { cpu: number; outcome: string };
const visits = new Map<string, Visit[]>();

type TailEvent = {
  cpuTime?: number;
  outcome?: string;
  event?: { request?: { headers?: Record<string, string> } } | null;
};

function read(event: TailEvent) {
  const headers = event.event?.request?.headers;
  const screen = headers?.["x-screen"];
  if (headers?.["user-agent"] !== VISITOR || !screen || typeof event.cpuTime !== "number") return;
  const list = visits.get(screen) ?? [];
  list.push({ cpu: event.cpuTime, outcome: event.outcome ?? "unknown" });
  visits.set(screen, list);
}

// Wrangler prints one JSON object after another, each over several lines that end with a lone "}".
const tail = spawn(
  process.execPath,
  ["node_modules/wrangler/bin/wrangler.js", "tail", WORKER, "--format", "json"],
  { stdio: ["ignore", "pipe", "inherit"] },
);
let pending = "";
tail.stdout.setEncoding("utf8").on("data", (text: string) => {
  pending += text;
  for (let end = pending.search(/^\}/m); end >= 0; end = pending.search(/^\}/m)) {
    const start = pending.search(/^\{/m);
    if (start >= 0 && start < end) read(JSON.parse(pending.slice(start, end + 1)) as TailEvent);
    pending = pending.slice(end + 1);
  }
});

const statuses = new Map<string, Set<number>>();
async function open({ name, path, init }: (typeof SCREENS)[number]) {
  const response = await fetch(new URL(path, SITE), {
    ...init,
    headers: {
      ...(init?.headers as Record<string, string>),
      "User-Agent": VISITOR,
      "X-Screen": encodeURIComponent(name),
    },
  });
  await response.arrayBuffer();
  statuses.set(name, (statuses.get(name) ?? new Set()).add(response.status));
}

const percentile = (sorted: readonly number[], p: number) =>
  sorted[Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1)] ?? Number.NaN;

function summarize(name: string, list: readonly Visit[]) {
  const cpu = list.map((visit) => visit.cpu).sort((a, b) => a - b);
  return {
    screen: name,
    visits: cpu.length,
    "median ms": percentile(cpu, 50),
    "p99 ms": percentile(cpu, 99),
    "max ms": cpu.at(-1) ?? Number.NaN,
    [`over ${LIMIT_MS} ms`]: cpu.filter((ms) => ms > LIMIT_MS).length,
    "not ok": list.filter(({ outcome }) => outcome !== "ok").length,
  };
}

try {
  // The tail takes a few seconds to connect: wait for the first visit it sees, then start over.
  for (let tries = 0; visits.size === 0; tries += 1) {
    if (tries === 30 || tail.exitCode !== null) throw new Error("wrangler tail saw no visit");
    await open(SCREENS[1]!);
    await wait(1_000);
  }
  await wait(2_000);
  visits.clear();

  const total = SECONDS * PER_SECOND;
  const opened: Promise<void>[] = [];
  for (let visit = 0; visit < total; visit += 1) {
    opened.push(open(SCREENS[visit % SCREENS.length]!));
    await wait(1_000 / PER_SECOND);
  }
  await Promise.all(opened);
  await wait(5_000);

  const measured = SCREENS.map(({ name }) => ({
    ...summarize(name, visits.get(encodeURIComponent(name)) ?? []),
    status: [...(statuses.get(name) ?? [])].join(", "),
  }));
  console.table(measured);
  const all = [...visits.values()].flat();
  console.log(`${all.length} of ${total} visits measured`);
  console.table([summarize("all", all)]);
} finally {
  tail.kill();
}
