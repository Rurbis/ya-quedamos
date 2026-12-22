import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from "vitest";
import { readDailySettings, removePhotos, runDailyTasks, type DailySettings } from "./daily-task";

const SETTINGS: DailySettings = { supabaseUrl: "https://db.example", secretKey: "sb_secret_test" };

type Call = { url: string; method: string; headers: Record<string, string>; body: unknown };

/** A fake Supabase: answers each address with what the test says, and writes down the calls. */
function fakeSupabase(answers: Record<string, () => Response>) {
  const calls: Call[] = [];
  const fetcher = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    calls.push({
      url,
      method: init?.method ?? "GET",
      headers: init?.headers as Record<string, string>,
      body: typeof init?.body === "string" ? JSON.parse(init.body) : undefined,
    });
    const answer = answers[url.replace(SETTINGS.supabaseUrl, "")];
    if (!answer) throw new TypeError("fetch failed");
    return answer();
  });
  return { calls, fetcher: fetcher as unknown as typeof fetch };
}

const DAILY = "/rest/v1/rpc/run_daily_tasks";
const PHOTOS = "/storage/v1/object/receipts";

let logs: MockInstance<typeof console.log>;
let errors: MockInstance<typeof console.error>;

beforeEach(() => {
  logs = vi.spyOn(console, "log").mockImplementation(() => undefined);
  errors = vi.spyOn(console, "error").mockImplementation(() => undefined);
});

afterEach(() => vi.restoreAllMocks());

const printed = (spy: MockInstance<(...data: unknown[]) => void>) =>
  spy.mock.calls.map(([line]) => JSON.parse(String(line)) as unknown);

describe("readDailySettings", () => {
  it("takes the address and the secret key of the Worker", () => {
    expect(
      readDailySettings({
        SUPABASE_URL: "https://db.example/",
        SUPABASE_SECRET_KEY: "sb_secret_test",
      }),
    ).toEqual(SETTINGS);
    expect(errors).not.toHaveBeenCalled();
  });

  it("says which setting is missing, and never its value", () => {
    expect(
      readDailySettings({ SUPABASE_URL: "https://db.example", SUPABASE_SECRET_KEY: "" }),
    ).toBeNull();
    expect(readDailySettings({ SUPABASE_SECRET_KEY: "sb_secret_test" })).toBeNull();
    expect(readDailySettings({ SUPABASE_URL: 3 })).toBeNull();
    expect(printed(errors)).toEqual([
      { event: "daily_task.not_configured", missing: ["SUPABASE_SECRET_KEY"] },
      { event: "daily_task.not_configured", missing: ["SUPABASE_URL"] },
      { event: "daily_task.not_configured", missing: ["SUPABASE_URL", "SUPABASE_SECRET_KEY"] },
    ]);
    expect(JSON.stringify(errors.mock.calls)).not.toContain("sb_secret_test");
  });
});

describe("runDailyTasks", () => {
  it("does nothing without settings", async () => {
    const { fetcher, calls } = fakeSupabase({});
    expect(await runDailyTasks(null, fetcher)).toBeNull();
    expect(calls).toEqual([]);
  });

  it("has the database write down what is due, then deletes the loose photos", async () => {
    const loose = ["plan-1/a.jpg", "plan-2/b.jpg"];
    const { fetcher, calls } = fakeSupabase({
      [DAILY]: () => Response.json({ created: 4, paused: 1, receipts: loose }),
      [PHOTOS]: () => Response.json([{ name: loose[0] }, { name: loose[1] }]),
    });

    expect(await runDailyTasks(SETTINGS, fetcher)).toEqual({ created: 4, paused: 1, photos: 2 });
    expect(calls).toEqual([
      {
        url: `${SETTINGS.supabaseUrl}${DAILY}`,
        method: "POST",
        headers: { "Content-Type": "application/json", apikey: SETTINGS.secretKey },
        body: {},
      },
      {
        url: `${SETTINGS.supabaseUrl}${PHOTOS}`,
        method: "DELETE",
        headers: { "Content-Type": "application/json", apikey: SETTINGS.secretKey },
        body: { prefixes: loose },
      },
    ]);
    // Only counts: not the photos, nor the key.
    expect(printed(logs)).toEqual([{ event: "daily_task.done", created: 4, paused: 1, photos: 2 }]);
  });

  it("does not call Storage when no photo is loose", async () => {
    const { fetcher, calls } = fakeSupabase({
      [DAILY]: () => Response.json({ created: 0, paused: 0, receipts: [] }),
    });
    expect(await runDailyTasks(SETTINGS, fetcher)).toEqual({ created: 0, paused: 0, photos: 0 });
    expect(calls).toHaveLength(1);
  });

  it("fails loudly when the database refuses, so the run shows up as failed", async () => {
    const { fetcher, calls } = fakeSupabase({
      [DAILY]: () => Response.json({ message: "permission denied" }, { status: 401 }),
    });
    await expect(runDailyTasks(SETTINGS, fetcher)).rejects.toThrow("run_daily_tasks answered 401");
    expect(calls).toHaveLength(1);
    expect(printed(errors)).toEqual([{ event: "daily_task.database_failed", status: 401 }]);
  });

  it("refuses an answer of another shape", async () => {
    const { fetcher } = fakeSupabase({ [DAILY]: () => Response.json({ created: "4" }) });
    await expect(runDailyTasks(SETTINGS, fetcher)).rejects.toThrow();
  });

  it("keeps the expenses written down when the photos cannot be deleted", async () => {
    const { fetcher } = fakeSupabase({
      [DAILY]: () => Response.json({ created: 2, paused: 0, receipts: ["plan-1/a.jpg"] }),
      [PHOTOS]: () => new Response("busy", { status: 503 }),
    });
    expect(await runDailyTasks(SETTINGS, fetcher)).toEqual({ created: 2, paused: 0, photos: 0 });
    expect(printed(errors)).toEqual([{ event: "daily_task.photos_failed", status: 503 }]);
  });
});

describe("removePhotos", () => {
  it("counts what Storage really deleted", async () => {
    const { fetcher } = fakeSupabase({ [PHOTOS]: () => Response.json([{ name: "plan-1/a.jpg" }]) });
    expect(await removePhotos(SETTINGS, ["plan-1/a.jpg", "plan-1/gone.jpg"], fetcher)).toBe(1);
  });
});
