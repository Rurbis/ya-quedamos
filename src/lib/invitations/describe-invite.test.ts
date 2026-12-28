import { describe, expect, it } from "vitest";
import { describeInvite, describeLinkUsed, readPeopleLimit } from "./describe-invite";
import type { Invite } from "./invitations";

const NOW = new Date(2026, 11, 27, 20, 0);

const invite: Invite = {
  id: "1",
  name: "La playa",
  ending: "x7Kq2f",
  creatorId: "ana",
  createdBy: "Ana",
  createdAt: new Date(2026, 11, 27, 17, 32).toISOString(),
  expiresAt: new Date(2026, 11, 28, 17, 32).toISOString(),
  people: 3,
  maxPeople: 10,
};
const tell = (changes: Partial<Invite> = {}, me = "ana") =>
  describeInvite({ ...invite, ...changes }, me, NOW);

describe("describeInvite", () => {
  it("goes by its name", () => {
    expect(tell()).toEqual({
      title: "La playa",
      details: [
        "Termina en x7Kq2f",
        "Lo creaste hoy a las 5:32 p.m.",
        "Vence mañana · Entraron 3 de 10",
      ],
      which: "«La playa»",
    });
  });

  it("goes by its ending when it has no name", () => {
    expect(tell({ name: null, people: 0, maxPeople: null }, "luis")).toEqual({
      title: "Termina en x7Kq2f",
      details: ["Lo creó Ana hoy a las 5:32 p.m.", "Vence mañana · Nadie ha entrado"],
      which: "que termina en x7Kq2f",
    });
  });

  it("tells the ones from before by when they were made", () => {
    const createdAt = new Date(2026, 11, 20, 13, 5).toISOString();
    expect(tell({ name: null, ending: null, createdAt })).toMatchObject({
      title: "Link de invitación",
      details: ["Lo creaste el 20 de diciembre a la 1:05 p.m.", "Vence mañana · Entraron 3 de 10"],
      which: "que vence mañana",
    });
  });

  it("counts people as they are said", () => {
    const people = (count: number, maxPeople: number | null) =>
      tell({ people: count, maxPeople }).details.at(-1);
    expect(people(0, 1)).toBe("Vence mañana · Para 1 persona");
    expect(people(0, 5)).toBe("Vence mañana · Para 5 personas");
    expect(people(1, null)).toBe("Vence mañana · Entró 1");
    expect(people(2, null)).toBe("Vence mañana · Entraron 2");
  });
});

describe("describeLinkUsed", () => {
  const link = { name: "La playa", ending: "x7Kq2f", maxPeople: 2, isFull: false };

  it("says which one it was", () => {
    expect(describeLinkUsed(link)).toBe("Usó el link «La playa».");
    expect(describeLinkUsed({ ...link, name: null })).toBe("Usó el link que termina en x7Kq2f.");
    expect(describeLinkUsed({ ...link, name: null, ending: null })).toBeNull();
  });

  it("warns when it is full", () => {
    expect(describeLinkUsed({ ...link, isFull: true })).toBe(
      "Usó el link «La playa», que ya llegó a su límite de 2 personas. Puedes aceptar de todos modos.",
    );
  });
});

describe("readPeopleLimit", () => {
  it.each([
    ["", null],
    ["  ", null],
    ["1", 1],
    [" 50 ", 50],
    ["0", "wrong"],
    ["51", "wrong"],
    ["2.5", "wrong"],
    ["-3", "wrong"],
    ["diez", "wrong"],
  ])("reads %j as %j", (text, limit) => {
    expect(readPeopleLimit(text)).toBe(limit);
  });
});
