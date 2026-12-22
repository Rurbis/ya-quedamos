import { describe, expect, it } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import {
  DAILY_STEPS,
  SCAN_FAILURES,
  USD_PER_ANSWER,
  amIPlatformAdmin,
  describeAlert,
  estimatedCost,
  loadOverview,
  resolveAlert,
  resumeScans,
  scanState,
  updateScanSettings,
  type Overview,
} from "./platform";

const MONTH = {
  asked: 12,
  read: 8,
  not_a_receipt: 1,
  busy: 2,
  bad_answer: 1,
  out_of_credit: 0,
  misconfigured: 0,
  input_tokens: 9_000,
  output_tokens: 1_200,
};

const OVERVIEW: Overview = {
  generated_at: "2026-12-22T18:00:00+00:00",
  alerts: [
    {
      id: 7,
      kind: "scan_out_of_credit",
      created_at: "2026-12-22T15:00:00+00:00",
      last_seen_at: "2026-12-22T16:00:00+00:00",
      times: 3,
      emailed_at: null,
    },
  ],
  scans: {
    is_on: true,
    paused_until: null,
    monthly_per_person: 30,
    daily_total: 100,
    updated_at: "2026-12-20T12:00:00+00:00",
    today: 4,
    month: MONTH,
    days: [{ day: "2026-12-22", asked: 4 }],
  },
  people: { accounts: 10, new: 2, active: 5 },
  plans: { open: 6, moving: 3, archived: 1 },
  push: { devices: 4, sent: 20, failed: 1 },
  daily: {
    ran_at: "2026-12-22T12:00:00+00:00",
    created: 1,
    paused: 0,
    photos: 2,
    forgotten: 3,
    pushed: 4,
    failed: [],
    late: false,
  },
};

type Call = { name: string; args?: unknown };

/** Answers each function of the database with what it is given, and keeps what it was asked. */
function fakeSupabase(answers: Record<string, { data?: unknown; error?: { message: string } }>) {
  const calls: Call[] = [];
  const client = {
    rpc: async (name: string, args?: unknown) => {
      calls.push(args === undefined ? { name } : { name, args });
      const { data = null, error = null } = answers[name] ?? {};
      return { data, error };
    },
  };
  return { client: client as unknown as SupabaseClient<Database>, calls };
}

describe("loadOverview", () => {
  it("reads every number of the panel", async () => {
    const { client } = fakeSupabase({ platform_overview: { data: OVERVIEW } });
    expect(await loadOverview(client)).toEqual(OVERVIEW);
  });

  it("answers null to anybody who is not the author", async () => {
    const { client } = fakeSupabase({ platform_overview: { error: { message: "not_allowed" } } });
    expect(await loadOverview(client)).toBeNull();
  });

  it("lets any other failure through", async () => {
    const { client } = fakeSupabase({
      platform_overview: { error: { message: "Failed to fetch" } },
    });
    await expect(loadOverview(client)).rejects.toMatchObject({ message: "Failed to fetch" });
  });

  it("refuses an answer of another shape", async () => {
    const { client } = fakeSupabase({
      platform_overview: { data: { ...OVERVIEW, scans: { is_on: "sí" } } },
    });
    await expect(loadOverview(client)).rejects.toThrow();
  });
});

describe("the changes of the author", () => {
  it("asks the database whether the person is the author", async () => {
    const { client } = fakeSupabase({ am_i_platform_admin: { data: true } });
    expect(await amIPlatformAdmin(client)).toBe(true);
  });

  it("sends the switch and both limits together", async () => {
    const { client, calls } = fakeSupabase({});
    await updateScanSettings(client, { isOn: false, monthlyPerPerson: 12, dailyTotal: 80 });
    expect(calls).toEqual([
      {
        name: "update_scan_settings",
        args: { is_on: false, monthly_per_person: 12, daily_total: 80 },
      },
    ]);
  });

  it("ends a pause and closes an alert", async () => {
    const { client, calls } = fakeSupabase({});
    await resumeScans(client);
    await resolveAlert(client, 7);
    expect(calls).toEqual([
      { name: "resume_scans" },
      { name: "resolve_platform_alert", args: { alert_id: 7 } },
    ]);
  });

  it("lets the refusal of the database through, for the screen to say it", async () => {
    const { client } = fakeSupabase({
      update_scan_settings: { error: { message: "scan_limits_out_of_range" } },
    });
    await expect(
      updateScanSettings(client, { isOn: true, monthlyPerPerson: 101, dailyTotal: 0 }),
    ).rejects.toMatchObject({ message: "scan_limits_out_of_range" });
  });
});

describe("scanState", () => {
  it("is off when the author turned it off, even during a pause", () => {
    expect(scanState({ is_on: false, paused_until: "2026-12-22T19:00:00+00:00" })).toBe("off");
  });

  it("is paused while a pause lasts", () => {
    expect(scanState({ is_on: true, paused_until: "2026-12-22T19:00:00+00:00" })).toBe("paused");
  });

  it("is on otherwise", () => {
    expect(scanState({ is_on: true, paused_until: null })).toBe("on");
  });
});

describe("describeAlert", () => {
  it("says what happened and what to check", () => {
    expect(describeAlert("scan_out_of_credit").title).toBe("Se acabó el crédito de la IA");
    expect(describeAlert("scan_misconfigured").check).toContain("GEMINI_API_KEY");
  });

  it("still names an alert it does not know", () => {
    expect(describeAlert("something_new")).toEqual({
      title: "Alerta sin nombre",
      check: "El tipo es «something_new». Revisa la base de datos.",
    });
  });
});

describe("estimatedCost", () => {
  it("counts each time the AI answered, not the times it was busy", () => {
    // read 8 + not a receipt 1 + an answer that could not be read 1.
    expect(estimatedCost(MONTH)).toBeCloseTo(10 * USD_PER_ANSWER);
  });

  it("is zero without tickets", () => {
    expect(estimatedCost({ ...MONTH, read: 0, not_a_receipt: 0, bad_answer: 0 })).toBe(0);
  });
});

describe("the names of the panel", () => {
  it("names every failure of a scan the overview counts", () => {
    for (const [kind] of SCAN_FAILURES) expect(MONTH).toHaveProperty(kind);
  });

  it("names every step of the daily task that the database accepts", () => {
    expect(Object.keys(DAILY_STEPS).sort()).toEqual(["email", "notices", "photos", "push"]);
  });
});
