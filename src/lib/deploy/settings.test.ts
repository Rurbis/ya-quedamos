import { describe, expect, it } from "vitest";
import { newestMigration as readMigration } from "./migrations";
import { DEV_PROJECT, readSettings } from "./settings";

const READY = {
  NEXT_PUBLIC_SUPABASE_URL: "https://abcdefghijklmnopqrst.supabase.co",
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_example",
  NEXT_PUBLIC_TURNSTILE_SITE_KEY: "0x4AAAAAAAexample",
  NEXT_PUBLIC_VAPID_PUBLIC_KEY: "BExample",
  NEXT_PUBLIC_CONTACT_EMAIL: "hola@example.com",
  NEXT_PUBLIC_LEGAL_ADDRESS: "Calle Falsa 123, Hermosillo",
  ALERT_EMAIL_FROM: "Ya Quedamos <avisos@example.com>",
  SITE_URL: "https://example.com",
};
const newestMigration = "20270101100000";
const withToken = { hasDatabaseToken: true, newestMigration };
const withoutToken = { hasDatabaseToken: false, newestMigration };
const problemsOf = (change: Partial<Record<keyof typeof READY, string>>, token = withToken) =>
  readSettings("production", { ...READY, ...change }, token).problems;

describe("readSettings for production", () => {
  it("lets a complete one through, with the project of its migrations", () => {
    const { problems, warnings, project, values } = readSettings("production", READY, withToken);
    expect({ problems, warnings, project }).toEqual({
      problems: [],
      warnings: [],
      project: "abcdefghijklmnopqrst",
    });
    expect(values).toEqual(READY);
  });

  it("refuses the database of development", () => {
    expect(problemsOf({ NEXT_PUBLIC_SUPABASE_URL: `https://${DEV_PROJECT}.supabase.co` })).toEqual([
      "Production has the database of development",
    ]);
  });

  it.each([
    "NEXT_PUBLIC_SUPABASE_URL",
    "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
    "NEXT_PUBLIC_TURNSTILE_SITE_KEY",
    "NEXT_PUBLIC_CONTACT_EMAIL",
    "NEXT_PUBLIC_LEGAL_ADDRESS",
    "SITE_URL",
  ] as const)("refuses to go without %s", (name) => {
    expect(problemsOf({ [name]: "  " })).toEqual([
      expect.stringMatching(new RegExp(`^Missing variable ${name}`)),
    ]);
  });

  it("refuses to go without the token that applies the migrations", () => {
    expect(problemsOf({}, withoutToken)).toEqual(["Missing secret SUPABASE_ACCESS_TOKEN"]);
  });

  it.each([
    ["ya-quedamos", "is not an address"],
    ["http://example.com", "https://"],
    ["https://example.com/", "without a path"],
    ["https://ya-quedamos.rurbis.workers.dev", "the domain of the app"],
  ])("refuses the address %s", (site, reason) => {
    expect(problemsOf({ SITE_URL: site })).toEqual([expect.stringContaining(reason)]);
  });

  it("refuses the key of Turnstile that lets everybody in", () => {
    expect(problemsOf({ NEXT_PUBLIC_TURNSTILE_SITE_KEY: "1x00000000000000000000AA" })).toEqual([
      expect.stringContaining("test key"),
    ]);
  });

  it("goes without push or a sender of its own, and says so", () => {
    const { problems, warnings } = readSettings(
      "production",
      { ...READY, NEXT_PUBLIC_VAPID_PUBLIC_KEY: undefined, ALERT_EMAIL_FROM: "" },
      withToken,
    );
    expect(problems).toEqual([]);
    expect(warnings).toHaveLength(2);
  });
});

describe("readSettings", () => {
  it("never publishes a secret key, nor repeats it", () => {
    for (const secret of ["sb_secret_abc123", "re_AbCdEfGh_123", "AIzaSyExample"]) {
      const problems = problemsOf({ NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: secret });
      expect(problems).toEqual([expect.stringContaining("looks like a secret key")]);
      expect(problems.join()).not.toContain(secret);
    }
  });

  it("refuses a value of two lines, which would add settings of its own", () => {
    expect(problemsOf({ NEXT_PUBLIC_LEGAL_ADDRESS: "Calle\nSITE_URL=https://otra.com" })).toEqual([
      "NEXT_PUBLIC_LEGAL_ADDRESS has more than one line",
    ]);
  });

  it("refuses an address that is not from Supabase", () => {
    expect(problemsOf({ NEXT_PUBLIC_SUPABASE_URL: "https://example.com" })).toHaveLength(1);
  });

  describe("for development", () => {
    const DEV = {
      NEXT_PUBLIC_SUPABASE_URL: `https://${DEV_PROJECT}.supabase.co`,
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_example",
      NEXT_PUBLIC_TURNSTILE_SITE_KEY: "0x4AAAAAAAexample",
    };

    it("knows where it lives, and goes without the token when its database is up to date", () => {
      const { values, problems, warnings, project } = readSettings(
        "dev",
        { ...DEV, APPLIED_MIGRATION: newestMigration },
        withoutToken,
      );
      expect(values.SITE_URL).toBe("https://ya-quedamos-dev.rurbis.workers.dev");
      expect({ project, problems, warnings }).toEqual({
        project: DEV_PROJECT,
        problems: [],
        warnings: [],
      });
    });

    it.each([undefined, "", "20261231100000"])(
      "refuses to publish ahead of its database (%s)",
      (applied) => {
        const variables = { ...DEV, APPLIED_MIGRATION: applied };
        expect(readSettings("dev", variables, withoutToken).problems).toEqual([
          expect.stringContaining("npm run db:push:dev"),
        ]);
        expect(readSettings("dev", variables, withToken).problems).toEqual([]);
      },
    );
  });
});

describe("newestMigration", () => {
  it("is the last file of supabase/migrations", () => {
    expect(readMigration()).toMatch(/^20\d{12}$/);
  });
});
