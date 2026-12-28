import { describe, expect, it } from "vitest";
import { formatMoney } from "@/lib/money/format-money";
import {
  canChange,
  describeDraft,
  describePayers,
  describeProblem,
  describeSplit,
  describeCovered,
  describeStake,
  formatPercent,
  listNames,
  nameGroup,
  nameOf,
} from "./describe-expense";
import { newDraft, readDraft, type ExpenseDraft } from "./draft";
import { stakeOf } from "./expenses";

const CROWD = {
  me: "me",
  people: [
    { id: "me", name: "Rubén" },
    { id: "ana", name: "Ana" },
    { id: "ines", name: "Inés" },
    { id: "luis", name: "Luis" },
    { id: "beto", name: "Beto" },
  ],
  // Beto left the Plan.
  current: ["me", "ana", "ines", "luis"],
};
const ids = (...list: string[]) => list.map((memberId) => ({ memberId }));

describe("names", () => {
  it("calls you «tú» and puts you last", () => {
    expect(nameOf(CROWD, "me")).toBe("Tú");
    expect(listNames(CROWD, ["me"])).toBe("Tú");
    expect(listNames(CROWD, ["me", "ana"])).toBe("Ana y tú");
    expect(listNames(CROWD, ["me", "ana", "luis"])).toBe("Ana, Luis y tú");
  });

  it("changes «y» for «e» before the sound of i", () => {
    expect(listNames(CROWD, ["ana", "ines"])).toBe("Ana e Inés");
    const hielo = { ...CROWD, people: [...CROWD.people, { id: "h", name: "Hielo" }] };
    expect(listNames(hielo, ["ana", "h"])).toBe("Ana y Hielo");
  });

  it("counts people when there are many, and copes with none or with somebody unknown", () => {
    expect(listNames(CROWD, ["me", "ana", "luis", "ines"])).toBe("4 personas");
    expect(nameGroup(CROWD, ["me", "ana", "luis", "ines"])).toBe("Todos");
    expect(nameGroup(CROWD, ["ana", "me"])).toBe("Ana y tú");
    expect(listNames(CROWD, [])).toBe("Nadie");
    expect(nameOf(CROWD, "beto")).toBe("Beto");
    expect(nameOf(CROWD, "nadie")).toBe("Alguien");
  });
});

describe("who paid and how it is split", () => {
  it("is said in one line", () => {
    expect(describePayers(CROWD, ids("me"))).toBe("Pagaste tú");
    expect(describePayers(CROWD, ids("ana"))).toBe("Pagó Ana");
    expect(describePayers(CROWD, ids("ana", "me"))).toBe("Pagaron Ana y tú");

    expect(describeSplit(CROWD, "equal", ids("me", "ana", "ines", "luis"))).toBe(
      "Todos, en partes iguales",
    );
    expect(describeSplit(CROWD, "equal", ids("me", "ana", "ines", "beto"))).toBe(
      "4 personas, en partes iguales",
    );
    expect(describeSplit(CROWD, "exact", ids("me", "ana"))).toBe("Ana y tú, con montos exactos");
    expect(describeSplit(CROWD, "percent", ids("ana", "luis"))).toBe("Ana y Luis, por porcentaje");
    expect(describeSplit(CROWD, "items", ids("me", "ana"))).toBe("Ana y tú, por artículo");
    expect(describeSplit(CROWD, "shares", ids("ana"))).toBe("Solo Ana");
    expect(describeSplit(CROWD, "shares", ids("me"))).toBe("Solo tú");
    expect(describeSplit(CROWD, "equal", [])).toBe("Falta elegir entre quiénes");
  });
});

describe("describeDraft", () => {
  const people = CROWD.current;
  const say = (changes: Partial<ExpenseDraft>) => {
    const draft = { ...newDraft("me", people, "2026-12-19"), ...changes };
    return describeDraft(
      CROWD,
      draft,
      readDraft(draft, people, "MXN", "2026-12-19"),
      draft.payerId,
      "MXN",
    );
  };

  it("says what each person puts in", () => {
    expect(say({})).toBe("Pagaste tú, entre 4");
    expect(say({ amount: "100" })).toBe("Pagaste tú, cada quien pone $25.00");
    expect(say({ amount: "100.01" })).toBe("Pagaste tú, cada quien pone cerca de $25.00");
  });

  it("says what it costs you when the parts are different", () => {
    const shares = { me: 2, ana: 1, ines: 1 };
    expect(say({ amount: "100", payerId: "ana", method: "shares", shares })).toBe(
      "Pagó Ana, a ti te tocan $50.00",
    );
    expect(say({ amount: "100", included: ["ana"] })).toBe("Pagaste tú, tú no participas");
    expect(say({ amount: "100", included: ["me"] })).toBe("Pagaste tú, a ti te tocan $100.00");
  });

  it("does not promise anything while it does not add up", () => {
    expect(say({ amount: "100", method: "exact", exact: { ana: "20", luis: "30" } })).toBe(
      "Pagaste tú, entre 2",
    );
    expect(say({ amount: "100", included: [] })).toBe("Pagaste tú");
  });
});

describe("describeProblem", () => {
  const money = (value: number) => formatMoney(value, "MXN");

  it("says how much is missing or left over", () => {
    expect(describeProblem(CROWD, { kind: "gap", gap: 2_000 }, money)).toBe("Falta asignar $20.00");
    expect(describeProblem(CROWD, { kind: "gap", gap: -150 }, money)).toBe("Sobran $1.50");
    expect(describeProblem(CROWD, { kind: "gap", gap: 50 }, formatPercent)).toBe(
      "Falta asignar 0.5\u00a0%",
    );
  });

  it("says who to look at", () => {
    expect(describeProblem(CROWD, { kind: "nobody" }, money)).toBe("Elige al menos a una persona");
    const unreadable = (id: string) => ({ kind: "unreadable", memberIds: [id] }) as const;
    expect(describeProblem(CROWD, unreadable("ana"), money)).toContain("Ana");
    expect(describeProblem(CROWD, unreadable("me"), money)).toContain("para ti");
  });

  it("says how many items are left", () => {
    expect(describeProblem(CROWD, { kind: "no_items" }, money)).toBe("Agrega al menos un artículo");
    const unassigned = (count: number) =>
      describeProblem(CROWD, { kind: "unassigned", count }, money);
    expect(unassigned(1)).toBe("Falta decir quién pidió 1 artículo");
    expect(unassigned(3)).toBe("Falta decir quién pidió 3 artículos");
  });
});

describe("what an expense means for you", () => {
  const expense = {
    payers: [{ memberId: "me", amountMinor: 10_000 }],
    split: [
      { memberId: "me", amountMinor: 4_000, weight: 1 },
      { memberId: "ana", amountMinor: 6_000, weight: 1 },
    ],
  };
  const say = (memberId: string, of = expense) => {
    const stake = stakeOf(of, memberId);
    return { netMinor: stake.netMinor, label: describeStake(stake).label };
  };

  it("is what you lent or what you owe", () => {
    expect(say("me")).toEqual({ netMinor: 6_000, label: "prestaste" });
    expect(say("ana")).toEqual({ netMinor: -6_000, label: "debes" });
    expect(say("luis")).toEqual({ netMinor: 0, label: "no participas" });
  });

  it("is nothing when you paid only for yourself", () => {
    const mine = { ...expense, split: [{ memberId: "me", amountMinor: 10_000, weight: 1 }] };
    expect(say("me", mine)).toEqual({ netMinor: 0, label: "a mano" });
  });

  it("says when it is paid, and how much is missing when only a part is", () => {
    const owed = stakeOf(expense, "ana");
    expect(describeStake(owed, 6_000)).toEqual({
      label: "pagaste",
      tone: "muted",
      amountMinor: 6_000,
      isPaid: true,
    });
    expect(describeStake(owed, 4_000)).toEqual({
      label: "debes",
      tone: "negative",
      amountMinor: 2_000,
      ofMinor: 6_000,
    });

    const lent = stakeOf(expense, "me");
    expect(describeStake(lent, 6_000)).toMatchObject({ label: "te pagaron", amountMinor: 6_000 });
    expect(describeStake(lent, 1_000)).toEqual({
      label: "te deben",
      tone: "positive",
      amountMinor: 5_000,
      ofMinor: 6_000,
    });
  });

  it("says it in a sentence once there are payments", () => {
    const tell = (memberId: string, coveredMinor: number) =>
      describeCovered(stakeOf(expense, memberId), coveredMinor, "MXN");
    expect(tell("ana", 0)).toBeNull();
    expect(tell("luis", 0)).toBeNull();
    expect(tell("ana", 6_000)).toBe("Ya pagaste tu parte.");
    expect(tell("me", 6_000)).toBe("Ya te pagaron lo que prestaste.");
    expect(tell("ana", 4_000)).toBe(
      "Debes $20.00 de $60.00. Los pagos cubren primero los gastos más viejos.",
    );
    expect(tell("me", 1_000)).toContain("Te deben $50.00 de $60.00.");
  });
});

describe("canChange", () => {
  const mine = { authorId: "me", deletedAt: null };
  const plan = (role: "admin" | "member", isReadOnly = false) => ({
    me: { id: "me", role },
    isReadOnly,
  });

  it("is for whoever wrote it down and for admins", () => {
    expect(canChange(plan("member"), mine)).toBe(true);
    expect(canChange(plan("member"), { ...mine, authorId: "ana" })).toBe(false);
    expect(canChange(plan("admin"), { ...mine, authorId: "ana" })).toBe(true);
  });

  it("is for nobody in an archived Plan or in the trash", () => {
    expect(canChange(plan("admin", true), mine)).toBe(false);
    expect(canChange(plan("admin"), { ...mine, deletedAt: "2026-12-19T00:00:00Z" })).toBe(false);
  });
});
