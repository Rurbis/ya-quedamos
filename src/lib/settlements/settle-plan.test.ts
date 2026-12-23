import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { MAX_AMOUNT_MINOR } from "@/lib/expenses/expenses";
import type { Member, Plan } from "@/lib/plans/plans";
import {
  answersFor,
  canAnswer,
  canCancel,
  canRecord,
  missingTransfers,
  newSettlementDraft,
  readSettlementDraft,
  settlementsToAnswer,
  withSide,
} from "./settle-plan";
import type { Settlement } from "./settlements";

const person = (id: string, balanceMinor = 0, changes: Partial<Member> = {}): Member => ({
  id,
  userId: `user-${id}`,
  name: id,
  photoPath: null,
  role: "member",
  status: "active",
  position: 0,
  balanceMinor,
  ...changes,
});

function planOf(members: Member[], changes: Partial<Plan> = {}): Plan {
  const [me] = members;
  if (!me) throw new Error("a Plan has somebody");
  return {
    id: "plan",
    name: "Playa",
    emoji: "🏖️",
    currency: "MXN",
    status: "active",
    isReadOnly: false,
    createdAt: "2026-12-01T10:00:00Z",
    lastActivityAt: "2026-12-19T10:00:00Z",
    trashedAt: null,
    createdBy: null,
    hasMovements: true,
    me,
    members,
    joinRequests: [],
    pendingSettlements: [],
    ...changes,
  };
}

const payment = (fromId: string, toId: string, changes: Partial<Settlement> = {}): Settlement => ({
  id: `${fromId}-${toId}`,
  fromId,
  toId,
  amountMinor: 100,
  status: "pending",
  authorId: fromId,
  deciderId: null,
  createdAt: "2026-12-19T20:00:00Z",
  ...changes,
});

const admin = { role: "admin" } as const;
const noAccount = { userId: null } as const;

describe("who answers for a payment", () => {
  const people = [
    person("luis"),
    person("abuela", 0, noAccount),
    person("eva", 0, { status: "deleted" }),
  ];

  it("is whoever received it", () => {
    const plan = planOf([person("me"), ...people]);
    expect(answersFor(plan, "me")).toBe(true);
    expect(answersFor(plan, "luis")).toBe(false);
    expect(answersFor(plan, "abuela")).toBe(false);
  });

  it("is an admin when they have no account or are gone, and only then", () => {
    const plan = planOf([person("me", 0, admin), ...people]);
    expect(answersFor(plan, "luis")).toBe(false);
    expect(answersFor(plan, "abuela")).toBe(true);
    expect(answersFor(plan, "eva")).toBe(true);
    expect(answersFor(plan, "nobody")).toBe(false);
  });

  it("only has something to answer while the Plan is open and the payment waits", () => {
    const pendingSettlements = [payment("luis", "me"), payment("me", "luis")];
    const plan = planOf([person("me"), ...people], { pendingSettlements });
    expect(settlementsToAnswer(plan).map(({ id }) => id)).toEqual(["luis-me"]);
    expect(settlementsToAnswer({ ...plan, isReadOnly: true })).toEqual([]);
    expect(canAnswer(plan, payment("luis", "me"))).toBe(true);
    expect(canAnswer(plan, payment("luis", "me", { status: "confirmed" }))).toBe(false);
    expect(canAnswer({ ...plan, isReadOnly: true }, payment("luis", "me"))).toBe(false);
  });
});

describe("canCancel", () => {
  it("lets whoever wrote it down take it back, and whoever received it undo it", () => {
    const plan = planOf([person("me"), person("luis")]);
    expect(canCancel(plan, payment("me", "luis"))).toBe(true);
    expect(canCancel(plan, payment("luis", "me"))).toBe(false);
    expect(canCancel(plan, payment("me", "luis", { status: "confirmed" }))).toBe(false);
    expect(canCancel(plan, payment("luis", "me", { status: "confirmed" }))).toBe(true);
    expect(canCancel(plan, payment("me", "luis", { status: "rejected" }))).toBe(false);
  });

  it("lets an admin do both, but never in an archived Plan", () => {
    const plan = planOf([person("me", 0, admin), person("luis"), person("ana")]);
    expect(canCancel(plan, payment("luis", "ana"))).toBe(true);
    expect(canCancel(plan, payment("luis", "ana", { status: "confirmed" }))).toBe(true);
    expect(canCancel({ ...plan, isReadOnly: true }, payment("luis", "ana"))).toBe(false);
  });
});

describe("what the form proposes", () => {
  it("puts your own payments first", () => {
    const plan = planOf([person("me", -100), person("ana", 600), person("luis", -500)]);
    expect(missingTransfers(plan)).toEqual([
      { from: "me", to: "ana", amountMinor: 100 },
      { from: "luis", to: "ana", amountMinor: 500 },
    ]);
    expect(newSettlementDraft(plan)).toEqual({ fromId: "me", toId: "ana", amount: null });
  });

  it("offers the payments of others only to an admin", () => {
    const others = [person("ana", 500), person("luis", -500)];
    expect(newSettlementDraft(planOf([person("me"), ...others]))).toEqual({
      fromId: "me",
      toId: "ana",
      amount: null,
    });
    const asAdmin = planOf([person("me", 0, admin), ...others]);
    expect(newSettlementDraft(asAdmin)).toEqual({ fromId: "luis", toId: "ana", amount: null });
    expect(canRecord(asAdmin, { from: "luis", to: "ana" })).toBe(true);
    expect(canRecord({ ...asAdmin, isReadOnly: true }, { from: "luis", to: "ana" })).toBe(false);
  });

  it("has nothing to offer to somebody alone", () => {
    expect(newSettlementDraft(planOf([person("me")]))).toBeNull();
    const left = person("luis", 0, { status: "left" });
    expect(newSettlementDraft(planOf([person("me"), left]))).toBeNull();
  });

  it("swaps the two sides when the other one is chosen", () => {
    const plan = planOf([person("me", 0, admin), person("ana"), person("luis")]);
    const draft = { fromId: "me", toId: "ana", amount: "50" };
    expect(withSide(plan, draft, "fromId", "ana")).toEqual({
      fromId: "ana",
      toId: "me",
      amount: "50",
    });
    expect(withSide(plan, draft, "toId", "luis")).toEqual({ ...draft, toId: "luis" });
    expect(withSide(plan, draft, "fromId", "luis")).toEqual({ ...draft, fromId: "luis" });
  });

  it("never leaves somebody who is not an admin out of the payment, nor paying themselves", () => {
    const ids = ["me", "ana", "luis", "eva"];
    const plan = planOf(ids.map((id) => person(id)));
    const choice = fc.tuple(
      fc.constantFrom("fromId" as const, "toId" as const),
      fc.constantFrom(...ids),
    );
    fc.assert(
      fc.property(fc.array(choice, { minLength: 1 }), (choices) => {
        let draft = { fromId: "me", toId: "ana", amount: null as string | null };
        for (const [side, id] of choices) {
          draft = withSide(plan, draft, side, id);
          expect(draft[side]).toBe(id);
          expect(draft.fromId).not.toBe(draft.toId);
          expect([draft.fromId, draft.toId]).toContain("me");
        }
      }),
    );
  });
});

describe("readSettlementDraft", () => {
  const plan = planOf([person("me", -12_050), person("ana", 12_050), person("luis")], {
    pendingSettlements: [payment("luis", "me")],
  });
  const read = (amount: string | null, toId = "ana") =>
    readSettlementDraft(plan, { fromId: "me", toId, amount });

  it("starts with what is missing between the two", () => {
    expect(read(null)).toEqual({
      amountText: "120.50",
      amountMinor: 12_050,
      problem: null,
      owedMinor: 12_050,
      waiting: undefined,
    });
    expect(read(null, "luis")).toMatchObject({ amountText: "", problem: "missing", owedMinor: 0 });
  });

  it("reads what was typed and says what is wrong", () => {
    expect(read("1,000")).toMatchObject({ amountMinor: 100_000, problem: null });
    expect(read("")).toMatchObject({ amountMinor: null, problem: "missing" });
    expect(read("0")).toMatchObject({ amountMinor: null, problem: "missing" });
    expect(read("mucho")).toMatchObject({ amountMinor: null, problem: "unreadable" });
    expect(read(String(MAX_AMOUNT_MINOR / 100))).toMatchObject({ problem: null });
    expect(read(String(MAX_AMOUNT_MINOR / 100 + 1))).toMatchObject({ problem: "too_large" });
  });

  it("notices another payment that waits between the same people", () => {
    const reading = readSettlementDraft(plan, { fromId: "luis", toId: "me", amount: "1" });
    expect(reading.waiting?.id).toBe("luis-me");
    expect(read("1", "luis").waiting).toBeUndefined();
  });
});
