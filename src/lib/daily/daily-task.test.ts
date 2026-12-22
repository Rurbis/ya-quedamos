import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from "vitest";
import { newVapidKeys } from "@/lib/push/vapid";
import { readDailySettings, removePhotos, runDailyTasks, type DailySettings } from "./daily-task";

const SETTINGS: DailySettings = {
  supabaseUrl: "https://db.example",
  secretKey: "sb_secret_test",
  push: null,
  alertEmail: null,
};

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
const NOTICES = "/rest/v1/rpc/forget_old_notifications";
const CLAIM = "/rest/v1/rpc/claim_pushes";
const FINISH = "/rest/v1/rpc/finish_pushes";
const RECORD = "/rest/v1/rpc/record_daily_run";
const CLAIM_EMAIL = "/rest/v1/rpc/claim_alert_email";
const recorded = () => new Response(null, { status: 204 });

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

  it("takes the VAPID keys too, when the Worker has them", () => {
    const settings = readDailySettings({
      SUPABASE_URL: "https://db.example",
      SUPABASE_SECRET_KEY: "sb_secret_test",
      VAPID_PUBLIC_KEY: "BPub",
      VAPID_PRIVATE_KEY: "priv",
    });
    expect(settings?.push).toMatchObject({
      supabaseUrl: "https://db.example",
      vapid: { publicKey: "BPub", privateKey: "priv" },
    });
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
      [NOTICES]: () => Response.json(7),
      [RECORD]: recorded,
    });

    expect(await runDailyTasks(SETTINGS, fetcher)).toEqual({
      created: 4,
      paused: 1,
      photos: 2,
      forgotten: 7,
      pushed: 0,
      failed: [],
      email: "off",
    });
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
      {
        url: `${SETTINGS.supabaseUrl}${NOTICES}`,
        method: "POST",
        headers: { "Content-Type": "application/json", apikey: SETTINGS.secretKey },
        body: {},
      },
      {
        url: `${SETTINGS.supabaseUrl}${RECORD}`,
        method: "POST",
        headers: { "Content-Type": "application/json", apikey: SETTINGS.secretKey },
        body: {
          report: { created: 4, paused: 1, photos: 2, forgotten: 7, pushed: 0, failed: [] },
        },
      },
    ]);
    // Only counts: not the photos, nor the key.
    expect(printed(logs)).toEqual([
      {
        event: "daily_task.done",
        created: 4,
        paused: 1,
        photos: 2,
        forgotten: 7,
        pushed: 0,
        failed: [],
        email: "off",
      },
    ]);
  });

  it("does not call Storage when no photo is loose", async () => {
    const { fetcher, calls } = fakeSupabase({
      [DAILY]: () => Response.json({ created: 0, paused: 0, receipts: [] }),
      [NOTICES]: () => Response.json(0),
      [RECORD]: recorded,
    });
    expect(await runDailyTasks(SETTINGS, fetcher)).toEqual({
      created: 0,
      paused: 0,
      photos: 0,
      forgotten: 0,
      pushed: 0,
      failed: [],
      email: "off",
    });
    expect(calls.map(({ url }) => url.replace(SETTINGS.supabaseUrl, ""))).toEqual([
      DAILY,
      NOTICES,
      RECORD,
    ]);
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

  it("keeps the expenses written down when the photos cannot be deleted, and says what failed", async () => {
    const { fetcher, calls } = fakeSupabase({
      [DAILY]: () => Response.json({ created: 2, paused: 0, receipts: ["plan-1/a.jpg"] }),
      [PHOTOS]: () => new Response("busy", { status: 503 }),
      [NOTICES]: () => new Response("busy", { status: 503 }),
      [RECORD]: recorded,
    });
    expect(await runDailyTasks(SETTINGS, fetcher)).toEqual({
      created: 2,
      paused: 0,
      photos: 0,
      forgotten: 0,
      pushed: 0,
      failed: ["photos", "notices"],
      email: "off",
    });
    expect(printed(errors)).toEqual([
      { event: "daily_task.photos_failed", status: 503 },
      { event: "daily_task.notices_failed", status: 503 },
    ]);
    expect(calls.at(-1)?.body).toMatchObject({ report: { failed: ["photos", "notices"] } });
  });

  it("goes on when Storage does not even answer", async () => {
    const { fetcher } = fakeSupabase({
      [DAILY]: () => Response.json({ created: 1, paused: 0, receipts: ["plan-1/a.jpg"] }),
      [NOTICES]: () => Response.json(3),
      [RECORD]: recorded,
    });
    expect(await runDailyTasks(SETTINGS, fetcher)).toMatchObject({
      created: 1,
      forgotten: 3,
      failed: ["photos"],
    });
    expect(printed(errors)).toEqual([
      { event: "daily_task.photos_failed", detail: "fetch failed" },
    ]);
  });

  it("says so when the run could not be written down, and still finishes", async () => {
    const { fetcher } = fakeSupabase({
      [DAILY]: () => Response.json({ created: 0, paused: 0, receipts: [] }),
      [NOTICES]: () => Response.json(0),
      [RECORD]: () => new Response("down", { status: 500 }),
    });
    expect(await runDailyTasks(SETTINGS, fetcher)).toMatchObject({ failed: [] });
    expect(printed(errors)).toEqual([{ event: "daily_task.record_failed", status: 500 }]);
  });

  it("sends the email of an alert that is still waiting for one", async () => {
    const alertEmail = {
      supabaseUrl: SETTINGS.supabaseUrl,
      secretKey: SETTINGS.secretKey,
      resendKey: "re_test",
      from: "Ya Quedamos <onboarding@resend.dev>",
      siteUrl: "https://app.example",
    };
    const quiet = fakeSupabase({
      [DAILY]: () => Response.json({ created: 0, paused: 0, receipts: [] }),
      [NOTICES]: () => Response.json(0),
      [CLAIM_EMAIL]: () => Response.json(null),
      [RECORD]: recorded,
    });
    expect(await runDailyTasks({ ...SETTINGS, alertEmail }, quiet.fetcher)).toMatchObject({
      email: "nothing",
      failed: [],
    });

    // The database cannot set the alerts aside: the email waits for the next try.
    const broken = fakeSupabase({
      [DAILY]: () => Response.json({ created: 0, paused: 0, receipts: [] }),
      [NOTICES]: () => Response.json(0),
      [CLAIM_EMAIL]: () => new Response("down", { status: 500 }),
      [RECORD]: recorded,
    });
    expect(await runDailyTasks({ ...SETTINGS, alertEmail }, broken.fetcher)).toMatchObject({
      email: "failed",
      failed: ["email"],
    });
  });

  it("sends the pushes that wait when it has the keys, and goes on if it cannot", async () => {
    const push = {
      supabaseUrl: SETTINGS.supabaseUrl,
      secretKey: SETTINGS.secretKey,
      vapid: { ...(await newVapidKeys()), subject: "https://example.com" },
    };
    const quiet = fakeSupabase({
      [DAILY]: () => Response.json({ created: 0, paused: 0, receipts: [] }),
      [NOTICES]: () => Response.json(0),
      [CLAIM]: () => Response.json([]),
      [RECORD]: recorded,
    });
    expect(await runDailyTasks({ ...SETTINGS, push }, quiet.fetcher)).toMatchObject({ pushed: 0 });
    expect(quiet.calls.map(({ url }) => url.replace(SETTINGS.supabaseUrl, ""))).toEqual([
      DAILY,
      NOTICES,
      CLAIM,
      RECORD,
    ]);

    // A full round may leave more: up to three rounds of ten.
    const waiting = Array.from({ length: 10 }, (_, index) => ({
      notification_id: index,
      endpoint: `https://example.com/not-a-push-service/${index}`,
      p256dh: "",
      auth: "",
      kind: "expense_added",
      plan_id: "plan",
      entity_id: "expense",
      facts: {},
    }));
    const busy = fakeSupabase({
      [DAILY]: () => Response.json({ created: 30, paused: 0, receipts: [] }),
      [NOTICES]: () => Response.json(0),
      [CLAIM]: () => Response.json(waiting),
      [FINISH]: () => new Response(null, { status: 204 }),
      [RECORD]: recorded,
    });
    await runDailyTasks({ ...SETTINGS, push }, busy.fetcher);
    const claims = busy.calls.filter(({ url }) => url.endsWith(CLAIM));
    expect(claims.map(({ body }) => body)).toEqual([
      { deliveries: 10 },
      { deliveries: 10 },
      { deliveries: 10 },
    ]);

    const failing = fakeSupabase({
      [DAILY]: () => Response.json({ created: 1, paused: 0, receipts: [] }),
      [NOTICES]: () => Response.json(0),
      [CLAIM]: () => new Response("down", { status: 500 }),
      [RECORD]: recorded,
    });
    expect(await runDailyTasks({ ...SETTINGS, push }, failing.fetcher)).toMatchObject({
      created: 1,
      pushed: 0,
      failed: ["push"],
    });
    expect(printed(errors)).toEqual([
      { event: "daily_task.push_failed", detail: "claim_pushes answered 500" },
    ]);
  });
});

describe("removePhotos", () => {
  it("counts what Storage really deleted", async () => {
    const { fetcher } = fakeSupabase({ [PHOTOS]: () => Response.json([{ name: "plan-1/a.jpg" }]) });
    expect(await removePhotos(SETTINGS, ["plan-1/a.jpg", "plan-1/gone.jpg"], fetcher)).toBe(1);
  });
});
