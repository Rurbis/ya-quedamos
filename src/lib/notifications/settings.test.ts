import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import type { Database } from "@/lib/supabase/database.types";
import {
  ALL_ON,
  loadNoticeSettings,
  NOTICE_GROUPS,
  saveNoticeSettings,
  settingOf,
} from "./settings";

type Reply = { data?: unknown; error: { message: string } | null };

/** Stands in for Supabase: every question gets the same reply, and each step of it is remembered. */
function fakeSupabase(reply: Reply) {
  const calls: unknown[][] = [];
  const query: object = new Proxy(
    {},
    {
      get: (_, method) =>
        method === "then"
          ? (resolve: (value: Reply) => void) => resolve(reply)
          : (...call: unknown[]) => {
              calls.push([method, ...call]);
              return query;
            },
    },
  );
  return { client: query as SupabaseClient<Database>, calls };
}

describe("the notice settings", () => {
  it("are all on until someone saves them", async () => {
    const { client } = fakeSupabase({ data: null, error: null });

    await expect(loadNoticeSettings(client)).resolves.toEqual(ALL_ON);
    expect(Object.values(ALL_ON)).toEqual(Array(8).fill(true));
  });

  it("come back as they were saved", async () => {
    const saved = { ...ALL_ON, expenses_bell: false, reminders_push: false };
    const { client, calls } = fakeSupabase({ data: saved, error: null });

    await expect(loadNoticeSettings(client)).resolves.toEqual(saved);
    expect(calls[0]).toEqual(["from", "notification_settings"]);
  });

  it("are saved all eight at once", async () => {
    const chosen = { ...ALL_ON, payments_push: false };
    const { client, calls } = fakeSupabase({ data: null, error: null });

    await saveNoticeSettings(client, chosen);

    expect(calls).toEqual([["rpc", "save_notification_settings", chosen]]);
  });

  it("say so when they could not be saved", async () => {
    const { client } = fakeSupabase({ data: null, error: { message: "not_signed_in" } });

    await expect(saveNoticeSettings(client, ALL_ON)).rejects.toEqual({ message: "not_signed_in" });
  });

  it("name one column for each group and channel", () => {
    const names = NOTICE_GROUPS.flatMap((group) => [
      settingOf(group, "bell"),
      settingOf(group, "push"),
    ]);

    expect(names.toSorted()).toEqual(Object.keys(ALL_ON).toSorted());
  });
});
