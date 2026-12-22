import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import type { Database } from "@/lib/supabase/database.types";
import {
  describeNextReminder,
  loadMyReminders,
  nextReminder,
  remindDebt,
  REMIND_EVERY_MS,
  whatsappLink,
} from "./reminders";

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

const PLAN = "11111111-1111-4111-8111-111111111111";
const ME = "22222222-2222-4222-8222-222222222222";
const LUIS = "33333333-3333-4333-8333-333333333333";
const SOFIA = "44444444-4444-4444-8444-444444444444";
const NOW = new Date(2026, 11, 22, 10, 0);
const hoursAgo = (hours: number) => new Date(NOW.getTime() - hours * 3_600_000).toISOString();

describe("the reminders", () => {
  it("are read for the last 24 hours, mine in this Plan", async () => {
    const { client, calls } = fakeSupabase({
      data: [{ to_member_id: LUIS, created_at: hoursAgo(2) }],
      error: null,
    });

    await expect(loadMyReminders(client, PLAN, ME, NOW)).resolves.toEqual([
      { toMemberId: LUIS, createdAt: hoursAgo(2) },
    ]);
    expect(calls).toContainEqual(["from", "debt_reminders"]);
    expect(calls).toContainEqual(["eq", "plan_id", PLAN]);
    expect(calls).toContainEqual(["eq", "from_member_id", ME]);
    expect(calls).toContainEqual(["gt", "created_at", hoursAgo(24)]);
  });

  it("are sent by the database, which says when", async () => {
    const { client, calls } = fakeSupabase({ data: NOW.toISOString(), error: null });

    await expect(remindDebt(client, PLAN, LUIS)).resolves.toBe(NOW.toISOString());
    expect(calls).toEqual([["rpc", "remind_debt", { plan_id: PLAN, member_id: LUIS }]]);
  });

  it("come back as the refusal of the database", async () => {
    const { client } = fakeSupabase({ data: null, error: { message: "reminded_recently" } });

    await expect(remindDebt(client, PLAN, LUIS)).rejects.toEqual({ message: "reminded_recently" });
  });

  it("open again 24 hours after the last one to that person", () => {
    const reminders = [
      { toMemberId: LUIS, createdAt: hoursAgo(20) },
      { toMemberId: LUIS, createdAt: hoursAgo(2) },
      { toMemberId: SOFIA, createdAt: hoursAgo(30) },
    ];

    expect(nextReminder(reminders, LUIS, NOW)).toEqual(
      new Date(NOW.getTime() - 2 * 3_600_000 + REMIND_EVERY_MS),
    );
    expect(nextReminder(reminders, SOFIA, NOW)).toBeNull();
    expect(nextReminder([], LUIS, NOW)).toBeNull();
  });

  it("say when they open again", () => {
    const tomorrow = new Date(2026, 11, 23, 8, 0);
    const tonight = new Date(2026, 11, 22, 21, 30);

    expect(describeNextReminder(tomorrow, NOW)).toMatch(
      /^Ya le recordaste\. Puedes otra vez mañana a las 8:00/,
    );
    expect(describeNextReminder(tonight, NOW)).toMatch(/otra vez hoy a las 9:30/);
  });
});

describe("the WhatsApp message", () => {
  const read = (link: string) => {
    const url = new URL(link);
    expect(url.origin + url.pathname).toBe("https://wa.me/");
    return url.searchParams.get("text");
  };

  it("says how much, in which Plan, and where to see it", () => {
    const link = whatsappLink({
      debtorName: "Luis",
      amountMinor: 35_000,
      currency: "MXN",
      planName: "Depa",
      planEmoji: "🏠",
      link: "https://yaquedamos.app/planes/abc?ver=saldos",
    });

    expect(read(link)).toBe(
      "Hola, Luis. En 🏠 Depa te toca pagarme $350.00.\n" +
        "Las cuentas están en Ya Quedamos: https://yaquedamos.app/planes/abc?ver=saldos",
    );
  });

  it("has no link for someone who could not open it", () => {
    const link = whatsappLink({
      debtorName: "Pepe & Co",
      amountMinor: 1_050,
      currency: "MXN",
      planName: "Viaje #2",
      planEmoji: "✈️",
    });

    expect(read(link)).toBe(
      "Hola, Pepe & Co. En ✈️ Viaje #2 te toca pagarme $10.50.\nLo anotamos en Ya Quedamos.",
    );
  });
});
