import { readFileSync } from "node:fs";
import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import type { Database } from "@/lib/supabase/database.types";
import { CURRENCIES, currencyName } from "./currencies";
import { DEFAULT_EMOJI, PLAN_EMOJIS } from "./emojis";
import { planPath, readPlanId } from "./plan-path";
import {
  addPendingMember,
  archivePlan,
  countMissingPayments,
  countedMembers,
  createPlan,
  currentMembers,
  deletePlan,
  deletePlanForever,
  leavePlan,
  loadPlan,
  loadPlans,
  removeMember,
  renamePendingMember,
  reopenPlan,
  restorePlan,
  setMemberRole,
  updatePlan,
  type Member,
  type Plan,
} from "./plans";
import { summarizePlans } from "./summarize-plans";

const ID = "11111111-2222-4333-8444-555555555555";

type Reply = { data: unknown; error: { message: string } | null };

/** Stands in for Supabase: answers every function with the same reply and remembers the calls. */
function fakeSupabase(reply: Reply = { data: null, error: null }) {
  const calls: unknown[][] = [];
  const client = {
    rpc: async (...call: unknown[]) => {
      calls.push(call);
      return reply;
    },
  };
  return { client: client as unknown as SupabaseClient<Database>, calls };
}

const memberRow = (id: string, changes: object = {}) => ({
  id,
  user_id: `user-${id}`,
  name: id,
  photo: null,
  role: "member",
  status: "active",
  position: 0,
  balance_minor: 0,
  ...changes,
});

const planRow = {
  id: ID,
  name: "Playa",
  emoji: "🏖️",
  currency: "MXN",
  status: "active",
  created_by: "user-ana",
  has_movements: true,
  created_at: "2026-12-01T10:00:00Z",
  last_activity_at: "2026-12-19T10:00:00Z",
  trashed_at: null,
  my_member_id: "ana",
  members: [
    memberRow("ana", { role: "admin", balance_minor: 500 }),
    memberRow("luis", { balance_minor: -500 }),
  ],
  join_requests: [
    {
      id: "request",
      name: "Sofía",
      photo: null,
      was_member: true,
      link: { name: null, ending: "x7Kq2f", max_people: 5, is_full: false },
    },
  ],
  pending_settlements: [
    {
      id: "payment",
      plan_id: ID,
      from_member_id: "luis",
      to_member_id: "ana",
      amount_minor: 500,
      status: "pending",
      created_by_member_id: "luis",
      decided_by_member_id: null,
      created_at: "2026-12-19T10:00:00Z",
      decided_at: null,
    },
  ],
};

describe("loadPlans", () => {
  it("reads each Plan with its members and finds who is asking", async () => {
    const { client, calls } = fakeSupabase({ data: [planRow], error: null });
    const [plan] = await loadPlans(client);

    expect(calls).toEqual([["my_plans", { only_plan: undefined }]]);
    expect(plan).toMatchObject({
      id: ID,
      status: "active",
      isReadOnly: false,
      createdAt: "2026-12-01T10:00:00Z",
      lastActivityAt: "2026-12-19T10:00:00Z",
      trashedAt: null,
      createdBy: "user-ana",
      hasMovements: true,
    });
    expect(plan?.me).toEqual({
      id: "ana",
      userId: "user-ana",
      name: "ana",
      photoPath: null,
      role: "admin",
      status: "active",
      position: 0,
      balanceMinor: 500,
    });
    expect(plan?.members.map(({ id }) => id)).toEqual(["ana", "luis"]);
    expect(plan?.joinRequests).toEqual([
      {
        id: "request",
        name: "Sofía",
        photoPath: null,
        wasMember: true,
        link: { name: null, ending: "x7Kq2f", maxPeople: 5, isFull: false },
      },
    ]);
  });

  it("can only read one that is archived or in the trash", async () => {
    const trashed_at = "2026-12-20T10:00:00Z";
    const rows = [
      { ...planRow, status: "archived" },
      { ...planRow, status: "trashed", trashed_at },
    ];
    const plans = await loadPlans(fakeSupabase({ data: rows, error: null }).client);
    expect(
      plans.map(({ status, isReadOnly, trashedAt }) => ({ status, isReadOnly, trashedAt })),
    ).toEqual([
      { status: "archived", isReadOnly: true, trashedAt: null },
      { status: "trashed", isReadOnly: true, trashedAt: trashed_at },
    ]);
  });

  it("does not trust an answer with another shape", async () => {
    const wrong = [
      { ...planRow, status: "sold" },
      { ...planRow, members: [memberRow("ana", { balance_minor: 0.5 })] },
      { ...planRow, members: [memberRow("ana", { role: "owner" })] },
      { ...planRow, members: [memberRow("luis")] },
    ];
    for (const row of wrong) {
      await expect(loadPlans(fakeSupabase({ data: [row], error: null }).client)).rejects.toThrow();
    }
  });

  it("throws what the database said", async () => {
    const error = { message: "permission denied" };
    await expect(loadPlans(fakeSupabase({ data: null, error }).client)).rejects.toBe(error);
  });
});

describe("loadPlan", () => {
  it("asks for one", async () => {
    const { client, calls } = fakeSupabase({ data: [planRow], error: null });
    await expect(loadPlan(client, ID)).resolves.toMatchObject({ id: ID });
    expect(calls).toEqual([["my_plans", { only_plan: ID }]]);
  });

  it("is null when it is not theirs", async () => {
    await expect(loadPlan(fakeSupabase({ data: [], error: null }).client, ID)).resolves.toBeNull();
  });
});

describe("the changes to a Plan", () => {
  const details = { name: "Playa", emoji: "🏖️", currency: "MXN" };

  it("ask the right function", async () => {
    const { client, calls } = fakeSupabase({ data: ID, error: null });
    await expect(createPlan(client, details)).resolves.toBe(ID);
    await updatePlan(client, ID, details);
    await archivePlan(client, ID);
    await reopenPlan(client, ID);
    await deletePlan(client, ID);
    await restorePlan(client, ID);
    await deletePlanForever(client, ID);
    await leavePlan(client, ID);
    await addPendingMember(client, ID, "Tío Juan");
    await renamePendingMember(client, ID, "juan", "Juan");
    await setMemberRole(client, ID, "luis", "admin");
    await removeMember(client, ID, "luis");

    expect(calls).toEqual([
      ["create_plan", details],
      ["update_plan", { plan_id: ID, ...details }],
      ["archive_plan", { plan_id: ID }],
      ["reopen_plan", { plan_id: ID }],
      ["delete_plan", { plan_id: ID }],
      ["restore_plan", { plan_id: ID }],
      ["delete_plan_forever", { plan_id: ID }],
      ["leave_plan", { plan_id: ID }],
      ["add_pending_member", { plan_id: ID, name: "Tío Juan" }],
      ["rename_pending_member", { plan_id: ID, member_id: "juan", name: "Juan" }],
      ["set_member_role", { plan_id: ID, member_id: "luis", role: "admin" }],
      ["remove_member", { plan_id: ID, member_id: "luis" }],
    ]);
  });

  it("throw when the database refuses", async () => {
    const error = { message: "admin_only" };
    const { client } = fakeSupabase({ data: null, error });
    await expect(archivePlan(client, ID)).rejects.toBe(error);
    await expect(createPlan(client, details)).rejects.toBe(error);
  });
});

const member = (id: string, changes: Partial<Member> = {}): Member => ({
  id,
  userId: null,
  name: id,
  photoPath: null,
  role: "member",
  status: "active",
  position: 0,
  balanceMinor: 0,
  ...changes,
});

describe("who counts in a Plan", () => {
  const members = [
    member("ana", { balanceMinor: 300 }),
    member("luis", { balanceMinor: -100 }),
    member("sofia", { status: "left" }),
    member("gone", { status: "deleted", balanceMinor: -200 }),
  ];

  it("separates who is in it from who still has something to settle", () => {
    expect(currentMembers({ members }).map(({ id }) => id)).toEqual(["ana", "luis"]);
    expect(countedMembers({ members }).map(({ id }) => id)).toEqual(["ana", "luis", "gone"]);
  });

  it("counts the payments left", () => {
    expect(countMissingPayments({ members })).toBe(2);
    expect(countMissingPayments({ members: [member("ana")] })).toBe(0);
  });
});

describe("summarizePlans", () => {
  const plan = (
    name: string,
    currency: string,
    balanceMinor: number,
    isReadOnly = false,
  ): Plan => ({
    id: name,
    name,
    emoji: "🏖️",
    currency,
    status: isReadOnly ? "archived" : "active",
    isReadOnly,
    createdAt: "2026-12-01T10:00:00Z",
    lastActivityAt: "2026-12-19T10:00:00Z",
    trashedAt: null,
    createdBy: null,
    hasMovements: true,
    me: member("ana", { balanceMinor }),
    members: [],
    joinRequests: [],
    pendingSettlements: [],
  });

  it("never adds two currencies, nor what is owed with what is owing", () => {
    expect(
      summarizePlans([
        plan("Nueva York", "USD", 2_000),
        plan("Playa", "MXN", 50_000),
        plan("Depa", "MXN", -64_000),
        plan("Cena", "MXN", -1_000),
        plan("Vieja", "EUR", -900, true),
      ]),
    ).toEqual([
      { currency: "MXN", owedMinor: 50_000, owingMinor: 65_000, owingIn: ["Depa", "Cena"] },
      { currency: "USD", owedMinor: 2_000, owingMinor: 0, owingIn: [] },
    ]);
  });

  it("has nothing to say without open Plans", () => {
    expect(summarizePlans([plan("Vieja", "MXN", 0, true)])).toEqual([]);
  });
});

describe("planPath and readPlanId", () => {
  it("go both ways", () => {
    expect(planPath(ID)).toBe(`/planes/${ID}`);
    expect(planPath(ID, "ajustes")).toBe(`/planes/${ID}/ajustes`);
    expect(readPlanId(planPath(ID))).toBe(ID);
    expect(readPlanId(planPath(ID, "ajustes"))).toBe(ID);
    expect(readPlanId(`/planes/${ID.toUpperCase()}/`)).toBe(ID);
  });

  it("find no Plan where there is none", () => {
    const paths = ["/planes", "/planes/nuevo", "/planes/plan", `/planes/${ID}x`, `/otra/${ID}`];
    for (const path of paths) expect(readPlanId(path), path).toBeNull();
  });
});

describe("the choices of a new Plan", () => {
  it("are the currencies the database accepts, and Intl knows them", () => {
    const migration = readFileSync("supabase/migrations/20261219100000_plans.sql", "utf8");
    const list = /currency in \(([^)]+)\)/.exec(migration)?.[1] ?? "";
    const accepted = [...list.matchAll(/'([A-Z]{3})'/g)].map(([, code]) => code);
    expect(CURRENCIES.map(({ code }) => code).toSorted()).toEqual(accepted.toSorted());
    expect(Intl.supportedValuesOf("currency")).toEqual(expect.arrayContaining(accepted));
  });

  it("have a name each", () => {
    expect(currencyName("MXN")).toBe("Peso mexicano");
    expect(currencyName("XXX")).toBe("XXX");
    expect(new Set(PLAN_EMOJIS.map(({ name }) => name)).size).toBe(PLAN_EMOJIS.length);
    expect(new Set(PLAN_EMOJIS.map(({ emoji }) => emoji)).size).toBe(PLAN_EMOJIS.length);
    expect(DEFAULT_EMOJI).toBe("🏖️");
  });
});
