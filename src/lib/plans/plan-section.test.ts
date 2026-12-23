import { describe, expect, it } from "vitest";
import { PLAN_SECTIONS, readSection, sectionOf, sectionPath } from "./plan-section";
import type { Member, Plan } from "./plans";

const member = (id: string, balanceMinor = 0, status: Member["status"] = "active"): Member => ({
  id,
  userId: id,
  name: id,
  photoPath: null,
  role: "member",
  status,
  position: 0,
  balanceMinor,
});

function plan(balances: readonly number[], changes: Partial<Plan> = {}): Plan {
  const members = balances.map((balance, index) => member(`m${index}`, balance));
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
    createdBy: "m0",
    hasMovements: true,
    me: members[0] ?? member("m0"),
    members,
    joinRequests: [],
    pendingSettlements: [],
    ...changes,
  };
}

const payment: Plan["pendingSettlements"][number] = {
  id: "payment",
  fromId: "m1",
  toId: "m0",
  amountMinor: 500,
  status: "pending",
  authorId: "m1",
  deciderId: null,
  createdAt: "2026-12-19T10:00:00Z",
};

describe("sectionOf", () => {
  it("puts a Plan where nobody owes anything in its own section", () => {
    expect(sectionOf(plan([0, 0]))).toBe("settled");
  });

  it("keeps a Plan with something to settle among the open ones, also when it is between others", () => {
    expect(sectionOf(plan([500, -500]))).toBe("open");
    expect(sectionOf(plan([0, 500, -500]))).toBe("open");
  });

  it("waits until every payment is confirmed", () => {
    expect(sectionOf(plan([0, 0], { pendingSettlements: [payment] }))).toBe("open");
  });

  it("does not take a Plan that has not started for one that is settled", () => {
    expect(sectionOf(plan([0, 0], { hasMovements: false }))).toBe("open");
    expect(sectionOf(plan([0]))).toBe("open");
  });

  it("stays settled when somebody leaves afterwards", () => {
    const members = [member("m0"), member("m1", 0, "left")];
    expect(sectionOf(plan([], { members }))).toBe("settled");
  });

  it("goes by what an admin did with it before its accounts", () => {
    expect(sectionOf(plan([0, 0], { status: "archived", isReadOnly: true }))).toBe("archived");
    expect(sectionOf(plan([0, 0], { status: "trashed", isReadOnly: true }))).toBe("trash");
  });
});

describe("the address of a section", () => {
  it("is read the same way it is written", () => {
    for (const section of PLAN_SECTIONS) {
      const { pathname, searchParams } = new URL(sectionPath(section), "https://ejemplo.test");
      expect(pathname).toBe("/planes");
      expect(readSection(searchParams.get("ver"))).toBe(section);
    }
    expect(sectionPath("open")).toBe("/planes");
  });

  it("is the first one when it asks for something unknown", () => {
    expect(readSection("otra-cosa")).toBe("open");
  });
});
