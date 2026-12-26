import { describe, expect, it } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import {
  DAILY_STEPS,
  SCAN_FAILURES,
  amIPlatformAdmin,
  describeAlert,
  estimatedNeurons,
  loadOverview,
  nameSpace,
  percentUsed,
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
  space: {
    database: { used: 41_943_040, limit: 524_288_000 },
    photos: { used: 0, limit: 1_073_741_824 },
  },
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
    expect(describeAlert("scan_out_of_credit").title).toBe("Se acabó el cupo de la IA");
    expect(describeAlert("scan_misconfigured").check).toContain("RECEIPT_MODEL");
    expect(describeAlert("database_almost_full").check).toContain("500 MB");
    expect(describeAlert("photos_almost_full").check).toContain("subir fotos");
  });

  it("still names an alert it does not know", () => {
    expect(describeAlert("something_new")).toEqual({
      title: "Alerta sin nombre",
      check: "El tipo es «something_new». Revisa la base de datos.",
    });
  });
});

describe("estimatedNeurons", () => {
  it("counts what was read and what was written, like Cloudflare", () => {
    // What it said for one ticket: 811 in and 220 out were 13.37 neurons.
    expect(estimatedNeurons({ input_tokens: 811, output_tokens: 220 })).toBe(14);
    expect(estimatedNeurons(MONTH)).toBe(115);
  });

  it("is zero without tickets", () => {
    expect(estimatedNeurons({ input_tokens: 0, output_tokens: 0 })).toBe(0);
  });
});

describe("the space", () => {
  const MB = 1024 * 1024;

  it("is named the way people read it", () => {
    expect(nameSpace(0)).toBe("0 MB");
    expect(nameSpace(1)).toBe("menos de 1 MB");
    expect(nameSpace(412.9 * MB)).toBe("412 MB");
    expect(nameSpace(1024 * MB)).toBe("1 GB");
    expect(nameSpace(1536 * MB)).toBe("1.5 GB");
  });

  it("never says 80 % before the alert opens", () => {
    expect(percentUsed({ used: 7_999, limit: 10_000 })).toBe(79);
    expect(percentUsed({ used: 8_000, limit: 10_000 })).toBe(80);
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
