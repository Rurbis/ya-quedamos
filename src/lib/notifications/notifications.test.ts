import { readFileSync } from "node:fs";
import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import type { Database } from "@/lib/supabase/database.types";
import {
  countLabel,
  countUnread,
  describeNotice,
  FRIEND_NOTICE_KINDS,
  loadNotices,
  markNoticesRead,
  PLAN_NOTICE_KINDS,
  toNotice,
  type FriendNotice,
  type PlanNotice,
  type PlanNoticeFacts,
} from "./notifications";

type Reply = { data?: unknown; count?: number | null; error: { message: string } | null };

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
const EXPENSE = "22222222-2222-4222-8222-222222222222";

const facts = (more: Partial<PlanNoticeFacts> = {}): PlanNoticeFacts => ({
  plan: "Depa",
  emoji: "🏠",
  currency: "MXN",
  actor: "Ana",
  ...more,
});

const notice = (kind: PlanNotice["kind"], more: Partial<PlanNoticeFacts> = {}): PlanNotice => ({
  id: 1,
  planId: PLAN,
  kind,
  entityId: EXPENSE,
  facts: facts(more),
  createdAt: "2026-12-22T18:00:00Z",
  readAt: null,
});

const friendNotice = (kind: FriendNotice["kind"], actor: string | null = "Ana"): FriendNotice => ({
  id: 1,
  planId: null,
  kind,
  entityId: EXPENSE,
  facts: { actor },
  createdAt: "2026-12-22T18:00:00Z",
  readAt: null,
});

const row = (kind: string, id = 1) => ({
  id,
  plan_id: PLAN,
  kind,
  entity_id: EXPENSE,
  facts: facts({ description: "Tacos", amount_minor: 48_000 }),
  created_at: "2026-12-22T18:00:00Z",
  read_at: null,
});

describe("the kinds of notices", () => {
  it("are the kinds the database writes", () => {
    // The last migration that says which ones there are.
    const migration = readFileSync("supabase/migrations/20270103100000_friends.sql", "utf8");
    const known = /notifications_kind_known check \(kind in \(([^)]*)\)/.exec(migration)?.[1] ?? "";
    expect([...known.matchAll(/'([a-z_]+)'/g)].map(([, kind]) => kind).toSorted()).toEqual(
      [...PLAN_NOTICE_KINDS, ...FRIEND_NOTICE_KINDS].toSorted(),
    );
  });
});

describe("toNotice", () => {
  it("reads a row of the database", () => {
    expect(toNotice(row("expense_added"))).toEqual({
      id: 1,
      planId: PLAN,
      kind: "expense_added",
      entityId: EXPENSE,
      facts: facts({ description: "Tacos", amount_minor: 48_000 }),
      createdAt: "2026-12-22T18:00:00Z",
      readAt: null,
    });
  });

  it("reads one that is not about any Plan", () => {
    expect(
      toNotice({ ...row("friend_request"), plan_id: null, facts: { actor: "Ana" } }),
    ).toMatchObject({ planId: null, kind: "friend_request", facts: { actor: "Ana" } });
  });

  it("leaves out one about a Plan that does not say which", () => {
    expect(toNotice({ ...row("expense_added"), plan_id: null })).toBeNull();
  });

  it("leaves out a kind this version does not know yet", () => {
    expect(toNotice(row("party_invite"))).toBeNull();
  });

  it("leaves out one whose facts are broken", () => {
    expect(toNotice({ ...row("expense_added"), facts: { plan: "Depa" } })).toBeNull();
  });
});

describe("loadNotices", () => {
  it("brings the latest 50, newest first, and skips what it cannot read", async () => {
    const { client, calls } = fakeSupabase({
      data: [row("expense_added", 2), row("party_invite", 1)],
      error: null,
    });
    const notices = await loadNotices(client);
    expect(notices.map(({ id }) => id)).toEqual([2]);
    expect(calls).toContainEqual(["from", "notifications"]);
    expect(calls).toContainEqual(["order", "id", { ascending: false }]);
    expect(calls).toContainEqual(["limit", 50]);
  });

  it("throws what the database refused with", async () => {
    const { client } = fakeSupabase({ data: null, error: { message: "nope" } });
    await expect(loadNotices(client)).rejects.toEqual({ message: "nope" });
  });
});

describe("countUnread", () => {
  it("counts the ones nobody read, without bringing them", async () => {
    const { client, calls } = fakeSupabase({ count: 3, error: null });
    expect(await countUnread(client)).toBe(3);
    expect(calls).toContainEqual(["select", "id", { count: "exact", head: true }]);
    expect(calls).toContainEqual(["is", "read_at", null]);
  });

  it("is zero when the database says nothing", async () => {
    const { client } = fakeSupabase({ count: null, error: null });
    expect(await countUnread(client)).toBe(0);
  });

  it("throws what the database refused with", async () => {
    const { client } = fakeSupabase({ error: { message: "nope" } });
    await expect(countUnread(client)).rejects.toEqual({ message: "nope" });
  });
});

describe("markNoticesRead", () => {
  it("says whether it worked", async () => {
    const worked = fakeSupabase({ error: null });
    expect(await markNoticesRead(worked.client)).toBe(true);
    expect(worked.calls).toContainEqual(["rpc", "mark_notifications_read"]);
    expect(await markNoticesRead(fakeSupabase({ error: { message: "nope" } }).client)).toBe(false);
  });
});

describe("countLabel", () => {
  it("fits in the badge", () => {
    expect(countLabel(1)).toBe("1");
    expect(countLabel(9)).toBe("9");
    expect(countLabel(10)).toBe("9+");
  });
});

describe("describeNotice", () => {
  const balances = `/planes/${PLAN}?ver=saldos`;

  it("a new expense opens the expense", () => {
    expect(
      describeNotice(notice("expense_added", { description: "Tacos", amount_minor: 48_000 })),
    ).toEqual({
      topic: "expense",
      title: "Ana agregó «Tacos»",
      detail: "$480.00 · 🏠 Depa",
      href: `/planes/${PLAN}?gasto=${EXPENSE}`,
    });
  });

  it("one that wrote itself down", () => {
    expect(
      describeNotice(
        notice("recurring_added", { actor: null, description: "Internet", amount_minor: 60_000 }),
      ),
    ).toMatchObject({
      topic: "recurring",
      title: "Se anotó solo «Internet»",
      detail: "$600.00 · 🏠 Depa",
    });
  });

  it("somebody who wants to come in leads to the Plan, where it is answered", () => {
    expect(describeNotice(notice("join_request", { actor: "Beto" }))).toEqual({
      topic: "request",
      title: "Beto quiere unirse",
      detail: "🏠 Depa · Acéptalo o recházalo en el Plan",
      href: `/planes/${PLAN}`,
    });
  });

  it("whoever was let in is taken to the Plan", () => {
    expect(describeNotice(notice("join_accepted", { actor: "Ana" }))).toEqual({
      topic: "request",
      title: "Ana te aceptó en el Plan",
      detail: "🏠 Depa",
      href: `/planes/${PLAN}`,
    });
  });

  it("whoever is invited answers in Planes, and whoever invited goes to the Plan", () => {
    expect(describeNotice(notice("plan_invite", { actor: "Luis" }))).toEqual({
      topic: "request",
      title: "Luis te invitó a un Plan",
      detail: "🏠 Depa · Contesta en Planes",
      href: "/planes",
    });
    expect(describeNotice(notice("invite_accepted", { actor: "Ana" }))).toEqual({
      topic: "request",
      title: "Ana aceptó tu invitación",
      detail: "🏠 Depa",
      href: `/planes/${PLAN}`,
    });
  });

  it("friend requests lead to Amigos", () => {
    expect(describeNotice(friendNotice("friend_request"))).toEqual({
      topic: "friend",
      title: "Ana te mandó una solicitud de amistad",
      detail: "Contéstala en Amigos",
      href: "/amigos",
    });
    expect(describeNotice(friendNotice("friend_accepted", null))).toMatchObject({
      topic: "friend",
      title: "Alguien aceptó tu solicitud de amistad",
      href: "/amigos",
    });
  });

  it("a payment to confirm says whether it was for you", () => {
    const yours = notice("payment_to_confirm", {
      from: "Luis",
      to: "Ana",
      yours: true,
      amount_minor: 12_000,
    });
    expect(describeNotice(yours)).toEqual({
      topic: "payment",
      title: "Luis dice que te pagó",
      detail: "$120.00 · 🏠 Depa · Confirma si llegó",
      href: balances,
    });
    const forPepe = notice("payment_to_confirm", { from: "Luis", to: "Pepe", yours: false });
    expect(describeNotice(forPepe).title).toBe("Luis dice que le pagó a Pepe");
  });

  it("a payment that arrived, or did not", () => {
    const answered = { actor: "Ana", from: "Luis", amount_minor: 12_000 };
    expect(describeNotice(notice("payment_confirmed", { ...answered, yours: true }))).toEqual({
      topic: "payment",
      title: "Ana confirmó tu pago",
      detail: "$120.00 · 🏠 Depa",
      href: balances,
    });
    expect(describeNotice(notice("payment_confirmed", { ...answered, yours: false })).title).toBe(
      "Ana confirmó el pago de Luis",
    );
    expect(describeNotice(notice("payment_rejected", { ...answered, yours: true }))).toMatchObject({
      topic: "rejected",
      title: "Ana dice que no le llegó tu pago",
    });
    expect(describeNotice(notice("payment_rejected", { ...answered, yours: false })).title).toBe(
      "Ana dice que no le llegó el pago de Luis",
    );
  });

  it("a reminder says all that is owed", () => {
    expect(describeNotice(notice("debt_reminder", { amount_minor: 35_000 }))).toEqual({
      topic: "reminder",
      title: "Ana te recuerda lo que debes",
      detail: "Debes $350.00 · 🏠 Depa",
      href: balances,
    });
    expect(describeNotice(notice("debt_reminder")).detail).toBe("🏠 Depa");
  });

  it("whoever is gone is somebody", () => {
    expect(describeNotice(notice("expense_added", { actor: null })).title).toBe(
      "Alguien agregó «un gasto»",
    );
    expect(describeNotice(notice("payment_to_confirm", { from: null })).title).toBe(
      "Alguien dice que le pagó a Alguien",
    );
  });

  it("has words for every kind the database writes", () => {
    for (const kind of PLAN_NOTICE_KINDS) {
      expect(describeNotice(notice(kind)).title).not.toBe("");
    }
  });
});
