import { describe, expect, it } from "vitest";
import type { Expense } from "@/lib/expenses/expenses";
import type { Member } from "@/lib/plans/plans";
import type { Settlement } from "@/lib/settlements/settlements";
import { buildReport, fileName } from "./report";

const person = (id: string, name: string, changes: Partial<Member> = {}): Member => ({
  id,
  userId: `user-${id}`,
  name,
  photoPath: null,
  role: "member",
  status: "active",
  position: 0,
  balanceMinor: 0,
  ...changes,
});

function expense(
  id: string,
  spentOn: string,
  payers: Record<string, number>,
  split: Record<string, number>,
  changes: Partial<Expense> = {},
): Expense {
  const amountMinor = Object.values(payers).reduce((total, amount) => total + amount, 0);
  return {
    id,
    description: `Gasto ${id}`,
    amountMinor,
    spentOn,
    category: "food",
    notes: null,
    method: "exact",
    receiptPath: null,
    authorId: "ana",
    version: 1,
    createdAt: `${spentOn}T12:00:00Z`,
    deletedAt: null,
    deletedById: null,
    recurringId: null,
    payers: Object.entries(payers).map(([memberId, amount]) => ({
      memberId,
      amountMinor: amount,
    })),
    split: Object.entries(split).map(([memberId, amount]) => ({
      memberId,
      amountMinor: amount,
      weight: null,
    })),
    items: [],
    extras: {},
    ...changes,
  };
}

const payment = (
  id: string,
  fromId: string,
  toId: string,
  amountMinor: number,
  status: Settlement["status"],
): Settlement => ({
  id,
  fromId,
  toId,
  amountMinor,
  status,
  authorId: fromId,
  deciderId: status === "pending" ? null : toId,
  createdAt: "2026-12-20T12:00:00Z",
});

/*
 * Ana paid 900 for the three, Luis paid 300 for Ana and himself, and Luis already gave Ana 200.
 * Ana: paid 900, falls on her 450, received 200 → +250. Luis: paid 300, 450, sent 200 → +50.
 * Sofía: 300 → -300.
 */
const EXPENSES = [
  expense(
    "b",
    "2026-12-19",
    { luis: 30_000 },
    { ana: 15_000, luis: 15_000 },
    {
      description: "Tacos",
      category: "food",
      method: "equal",
    },
  ),
  expense(
    "a",
    "2026-12-18",
    { ana: 90_000 },
    { ana: 30_000, luis: 30_000, sofi: 30_000 },
    {
      description: "Cabaña",
      category: "lodging",
      method: "equal",
      notes: "El depósito lo regresan el domingo.",
    },
  ),
];

const SETTLEMENTS = [
  payment("p1", "luis", "ana", 20_000, "confirmed"),
  payment("p2", "sofi", "ana", 10_000, "pending"),
  payment("p3", "sofi", "luis", 5_000, "rejected"),
];

const MEMBERS = [
  person("ana", "Ana", { balanceMinor: 25_000, role: "admin" }),
  person("luis", "Luis", { balanceMinor: 5_000 }),
  person("sofi", "Sofía", { balanceMinor: -30_000, userId: null }),
  person("beto", "Beto", { status: "left" }),
];

const PLAN = { name: "Viaje a Oaxaca", emoji: "🌮", currency: "MXN", members: MEMBERS };

const report = buildReport({
  plan: PLAN,
  expenses: EXPENSES,
  settlements: SETTLEMENTS,
  today: "2026-12-21",
});

describe("buildReport", () => {
  it("says who took part with their real names, in order of arrival", () => {
    expect(report.people.map(({ name, note }) => [name, note])).toEqual([
      ["Ana", ""],
      ["Luis", ""],
      ["Sofía", "Sin cuenta"],
    ]);
  });

  it("adds up what each one paid, what falls on them and their payments", () => {
    expect(
      report.people.map(({ paidMinor, partMinor, sentMinor, receivedMinor }) => [
        paidMinor,
        partMinor,
        sentMinor,
        receivedMinor,
      ]),
    ).toEqual([
      [90_000, 45_000, 0, 20_000],
      [30_000, 45_000, 20_000, 0],
      [0, 30_000, 0, 0],
    ]);
  });

  it("keeps the balances of the database, and they agree with the sums", () => {
    for (const person of report.people) {
      expect(person.paidMinor - person.partMinor + person.sentMinor - person.receivedMinor).toBe(
        person.balanceMinor,
      );
    }
    expect(report.people.map(({ balanceMinor }) => balanceMinor)).toEqual([25_000, 5_000, -30_000]);
  });

  it("counts the total and lists the expenses, the first one first", () => {
    expect(report.totalMinor).toBe(120_000);
    expect(report.expenses.map(({ day, description }) => [day, description])).toEqual([
      ["2026-12-18", "Cabaña"],
      ["2026-12-19", "Tacos"],
    ]);
  });

  it("writes each expense in words", () => {
    expect(report.expenses[0]).toEqual({
      day: "2026-12-18",
      description: "Cabaña",
      category: "Hospedaje",
      amountMinor: 90_000,
      paidBy: "Ana",
      method: "Partes iguales",
      notes: "El depósito lo regresan el domingo.",
      shares: [
        { name: "Ana", paidMinor: 90_000, partMinor: 30_000 },
        { name: "Luis", paidMinor: 0, partMinor: 30_000 },
        { name: "Sofía", paidMinor: 0, partMinor: 30_000 },
      ],
    });
    expect(report.expenses[1]?.notes).toBe("");
  });

  it("names everybody who paid, also who paid without taking a part", () => {
    const [shared] = buildReport({
      plan: PLAN,
      expenses: [expense("c", "2026-12-20", { sofi: 100, ana: 200 }, { luis: 300 })],
      settlements: [],
      today: "2026-12-21",
    }).expenses;
    expect(shared?.paidBy).toBe("Ana y Sofía");
    expect(shared?.shares.map(({ name }) => name)).toEqual(["Ana", "Luis", "Sofía"]);
  });

  it("lists every payment with where it stands, and only the confirmed one counts", () => {
    expect(report.payments).toEqual([
      {
        day: "2026-12-20",
        from: "Luis",
        to: "Ana",
        amountMinor: 20_000,
        status: "Confirmado",
        counts: true,
      },
      {
        day: "2026-12-20",
        from: "Sofía",
        to: "Ana",
        amountMinor: 10_000,
        status: "Falta confirmarlo",
        counts: false,
      },
      {
        day: "2026-12-20",
        from: "Sofía",
        to: "Luis",
        amountMinor: 5_000,
        status: "No se confirmó",
        counts: false,
      },
    ]);
  });

  it("says who pays whom to be even", () => {
    expect(report.transfers).toEqual([
      { from: "Sofía", to: "Ana", amountMinor: 25_000 },
      { from: "Sofía", to: "Luis", amountMinor: 5_000 },
    ]);
  });

  it("keeps who left while something of theirs counts, and says why", () => {
    const { people } = buildReport({
      plan: {
        ...PLAN,
        members: [
          person("ana", "Ana", { balanceMinor: 100 }),
          person("beto", "Beto", { status: "left", balanceMinor: -100 }),
          person("caro", "Caro", { status: "removed" }),
          person("dani", "Dani", { status: "deleted" }),
        ],
      },
      expenses: [expense("d", "2026-12-20", { ana: 100, caro: 50 }, { beto: 100, dani: 50 })],
      settlements: [],
      today: "2026-12-21",
    });
    expect(people.map(({ name, note }) => [name, note])).toEqual([
      ["Ana", ""],
      ["Beto", "Salió del Plan"],
      ["Caro", "Ya no está en el Plan"],
      ["Dani", "Borró su cuenta"],
    ]);
  });

  it("tells two people with the same name apart", () => {
    const { people } = buildReport({
      plan: { ...PLAN, members: [person("a", "Ana"), person("b", "Ana"), person("c", "Ana")] },
      expenses: [],
      settlements: [],
      today: "2026-12-21",
    });
    expect(people.map(({ name }) => name)).toEqual(["Ana", "Ana (2)", "Ana (3)"]);
  });

  it("still adds up somebody it does not know", () => {
    const { expenses, people } = buildReport({
      plan: PLAN,
      expenses: [expense("e", "2026-12-20", { ghost: 100 }, { ghost: 100 })],
      settlements: [payment("p", "ghost", "ana", 100, "confirmed")],
      today: "2026-12-21",
    });
    expect(expenses[0]?.paidBy).toBe("Alguien");
    expect(people).toHaveLength(3);
  });
});

describe("fileName", () => {
  it("names the Plan and the day", () => {
    expect(fileName("Viaje a Oaxaca", "2026-12-21", "xlsx")).toBe(
      "Ya Quedamos - Viaje a Oaxaca - 2026-12-21.xlsx",
    );
  });

  it("takes out what systems do not accept in a file name", () => {
    expect(fileName('Casa: "Renta" 1/2 <ene>?*|\\', "2026-12-21", "pdf")).toBe(
      "Ya Quedamos - Casa Renta 1 2 ene - 2026-12-21.pdf",
    );
    expect(fileName("Línea\u0000\nnueva\u0085", "2026-12-21", "pdf")).toBe(
      "Ya Quedamos - Línea nueva - 2026-12-21.pdf",
    );
  });

  it("keeps accents and emoji, cuts long names and drops final dots", () => {
    expect(fileName("Año nuevo 🎉...", "2026-12-21", "xlsx")).toBe(
      "Ya Quedamos - Año nuevo 🎉 - 2026-12-21.xlsx",
    );
    const long = fileName("😀".repeat(80), "2026-12-21", "xlsx");
    expect(
      Array.from(long.slice("Ya Quedamos - ".length, -" - 2026-12-21.xlsx".length)),
    ).toHaveLength(60);
  });

  it("has a name even when nothing is left", () => {
    expect(fileName("???", "2026-12-21", "xlsx")).toBe("Ya Quedamos - Plan - 2026-12-21.xlsx");
  });
});
