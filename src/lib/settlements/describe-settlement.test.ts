import { describe, expect, it } from "vitest";
import {
  describeAccountLine,
  describeEffect,
  describeHistory,
  describeMissingPayment,
  describeOutcome,
  describePayment,
  describeStanding,
  describeStatus,
  describeTotal,
} from "./describe-settlement";
import type { Settlement } from "./settlements";

const member = (id: string, name: string, userId: string | null = `user-${id}`) => ({
  id,
  name,
  userId,
  photoPath: null,
  role: "member" as const,
  status: "active" as const,
  position: 0,
  balanceMinor: 0,
});

const me = member("me", "Rubén");
const members = [
  me,
  member("ana", "Ana"),
  member("luis", "Luis"),
  member("abuela", "Abuela", null),
];
const plan = { me, members };
const asAdmin = { me: { ...me, role: "admin" as const }, members };
const crowd = { me: "me", people: members, current: members.map(({ id }) => id) };

const between = (fromId: string, toId: string) => ({ fromId, toId });

const payment = (changes: Partial<Settlement>): Settlement => ({
  id: "p",
  fromId: "me",
  toId: "ana",
  amountMinor: 100,
  status: "pending",
  authorId: "me",
  deciderId: null,
  createdAt: "2026-12-19T20:00:00Z",
  ...changes,
});

it("says who pays whom, from your side", () => {
  expect(describePayment(crowd, between("me", "ana"))).toBe("Le pagaste a Ana");
  expect(describePayment(crowd, between("luis", "me"))).toBe("Luis te pagó");
  expect(describePayment(crowd, between("luis", "ana"))).toBe("Luis le pagó a Ana");
  expect(describeMissingPayment(crowd, between("me", "ana"))).toBe("Le pagas a Ana");
  expect(describeMissingPayment(crowd, between("luis", "me"))).toBe("Luis te paga");
  expect(describeMissingPayment(crowd, between("luis", "ana"))).toBe("Luis le paga a Ana");
});

it("says where a payment stands and who has to move", () => {
  const tell = (changes: Partial<Settlement>, who = plan) =>
    describeStatus(who, crowd, payment(changes));
  expect(tell({})).toBe("Falta que Ana lo confirme");
  expect(tell({ toId: "me" })).toBe("Falta que lo confirmes");
  expect(tell({ toId: "abuela" })).toBe("Falta que un admin lo confirme");
  expect(describeStatus(asAdmin, crowd, payment({ toId: "abuela" }))).toBe(
    "Falta que lo confirmes",
  );
  expect(tell({ status: "confirmed", deciderId: "ana" })).toBe("Confirmado");
  expect(tell({ status: "rejected", deciderId: "ana" })).toBe("Ana no lo confirmó");
  expect(tell({ status: "rejected", deciderId: "me", toId: "me" })).toBe("No lo confirmaste");
});

it("says who wrote it down and who confirmed it", () => {
  const tell = (changes: Partial<Settlement>) => describeHistory(crowd, payment(changes), "ayer");
  expect(tell({})).toBe("Lo registraste ayer.");
  expect(tell({ authorId: "luis" })).toBe("Lo registró Luis ayer.");
  expect(tell({ status: "confirmed", deciderId: "ana" })).toBe(
    "Lo registraste ayer, y lo confirmó Ana.",
  );
  expect(tell({ status: "confirmed", authorId: "luis", deciderId: "me" })).toBe(
    "Lo registró Luis ayer, y lo confirmaste tú.",
  );
  expect(tell({ status: "confirmed", deciderId: "me" })).toBe("Lo registraste ayer.");
});

it("says before saving when it will count", () => {
  expect(describeOutcome(plan, "me")).toContain("porque tú lo recibiste");
  expect(describeOutcome(plan, "ana")).toBe("Cuenta cuando Ana lo confirme.");
  expect(describeOutcome(plan, "abuela")).toBe("Cuenta cuando un admin lo confirme.");
  expect(describeOutcome(asAdmin, "abuela")).toContain("no tiene cuenta");
});

it("says what the amount does to what is missing", () => {
  const tell = (sides: ReturnType<typeof between>, amountMinor: number | null, owedMinor: number) =>
    describeEffect(crowd, sides, { amountMinor, owedMinor }, "MXN");
  const mine = between("me", "ana");
  expect(tell(mine, 10_000, 10_000)).toBe("Con esto queda saldado");
  expect(tell(mine, 4_000, 10_000)).toBe("Después de este pago faltarían $60.00");
  expect(tell(mine, 12_000, 10_000)).toBe("Son $20.00 de más, que quedarían a tu favor");
  expect(tell(between("luis", "ana"), 12_000, 10_000)).toContain("a favor de Luis");
  expect(tell(mine, null, 10_000)).toBe("Faltan $100.00");
  expect(tell(mine, 500, 0)).toBe("Según las cuentas, no te toca pagarle a Ana");
  expect(tell(between("luis", "me"), 500, 0)).toBe("Según las cuentas, a Luis no le toca pagarte");
  expect(tell(between("luis", "ana"), 500, 0)).toContain("a Luis no le toca pagarle a Ana");
});

it("says how somebody stands", () => {
  expect(describeStanding(true, 5)).toEqual({ label: "te deben", tone: "positive" });
  expect(describeStanding(false, 5)).toEqual({ label: "le deben", tone: "positive" });
  expect(describeStanding(true, -5)).toEqual({ label: "debes", tone: "negative" });
  expect(describeStanding(false, -5)).toEqual({ label: "debe", tone: "negative" });
  expect(describeStanding(false, 0)).toEqual({ label: "a mano", tone: "muted" });
});

it("says a balance in a whole sentence", () => {
  expect(describeTotal(true, 30_000, "MXN")).toBe("Te deben $300.00");
  expect(describeTotal(false, -30_000, "MXN")).toBe("Debe $300.00");
  expect(describeTotal(true, 0, "MXN")).toBe("Estás a mano");
  expect(describeTotal(false, 0, "MXN")).toBe("Está a mano");
});

describe("describeAccountLine", () => {
  const expense = (paidMinor: number, partMinor: number) => ({
    kind: "expense" as const,
    id: "e",
    day: "2026-12-19",
    at: "2026-12-19T18:00:00Z",
    description: "Tacos",
    category: "food" as const,
    paidMinor,
    partMinor,
    netMinor: paidMinor - partMinor,
  });
  const settlement = (netMinor: number) => ({
    kind: "settlement" as const,
    id: "s",
    day: "2026-12-19",
    at: "2026-12-19T18:00:00Z",
    otherId: "ana",
    netMinor,
  });

  it("explains an expense", () => {
    expect(describeAccountLine(crowd, "me", expense(30_000, 10_000), "MXN")).toEqual({
      title: "Tacos",
      detail: "Pagaste $300.00, te tocan $100.00",
      label: "prestaste",
      tone: "positive",
    });
    expect(describeAccountLine(crowd, "luis", expense(30_000, 0), "MXN")).toMatchObject({
      detail: "Pagó $300.00, le tocan $0.00",
      label: "prestó",
    });
    expect(describeAccountLine(crowd, "luis", expense(0, 10_000), "MXN")).toMatchObject({
      detail: "Le tocan $100.00",
      label: "debe",
      tone: "negative",
    });
    expect(describeAccountLine(crowd, "me", expense(0, 10_000), "MXN").label).toBe("debes");
    expect(describeAccountLine(crowd, "me", expense(100, 100), "MXN")).toMatchObject({
      label: "a mano",
      tone: "muted",
    });
  });

  it("explains a payment", () => {
    const tell = (who: string, net: number) =>
      describeAccountLine(crowd, who, settlement(net), "MXN");
    expect(tell("me", 500)).toEqual({
      title: "Le pagaste a Ana",
      detail: null,
      label: "pagaste",
      tone: "positive",
    });
    expect(tell("me", -500)).toMatchObject({ title: "Ana te pagó", label: "recibiste" });
    expect(tell("luis", 500)).toMatchObject({ title: "Luis le pagó a Ana", label: "pagó" });
    expect(tell("luis", -500)).toMatchObject({ title: "Ana le pagó a Luis", label: "recibió" });
  });
});
