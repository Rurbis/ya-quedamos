import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { describeActivity } from "./activity";

const CROWD = {
  me: "me",
  people: [
    { id: "me", name: "Rubén" },
    { id: "ana", name: "Ana" },
    { id: "luis", name: "Luis" },
  ],
  current: ["me", "ana", "luis"],
};

const tell = (action: string, changes: unknown = {}, actorId: string | null = "ana", who = "x") =>
  describeActivity(
    { id: 1, action, actorId, entityId: who, changes, createdAt: "2026-12-19T12:00:00Z" },
    CROWD,
    "MXN",
  );

describe("describeActivity", () => {
  it("tells you what you did and what others did", () => {
    const tacos = { description: "Tacos", amount_minor: 30_000 };
    expect(tell("expense.created", tacos, "me")).toEqual({
      topic: "added",
      title: "Agregaste «Tacos»",
      details: ["$300.00"],
    });
    expect(tell("expense.created", tacos).title).toBe("Ana agregó «Tacos»");
    expect(tell("expense.deleted", tacos).title).toBe("Ana eliminó «Tacos»");
    expect(tell("expense.restored", tacos, "me").title).toBe("Restauraste «Tacos»");
  });

  it("tells what an expense was and what it is now", () => {
    expect(
      tell("expense.updated", {
        title: "Cena",
        description: ["Tacos", "Cena"],
        amount_minor: [30_000, 35_000],
        spent_on: ["2025-12-17", "2025-12-18"],
        category: ["food", "fun"],
        notes: [null, "Con propina"],
        split_method: ["equal", "shares"],
        payers: [
          [{ member_id: "ana", amount_minor: 30_000 }],
          [
            { member_id: "ana", amount_minor: 30_000 },
            { member_id: "me", amount_minor: 5_000 },
          ],
        ],
        split: [
          [{ member_id: "ana", value: 1 }],
          [
            { member_id: "ana", value: 1 },
            { member_id: "luis", value: 2 },
          ],
        ],
      }),
    ).toEqual({
      topic: "edited",
      title: "Ana cambió «Cena»",
      details: [
        "Nombre: Tacos → Cena",
        "Monto: $300.00 → $350.00",
        "Fecha: 17 de diciembre de 2025 → 18 de diciembre de 2025",
        "Categoría: Comida → Entretenimiento",
        "Pagó: Ana → Ana y tú",
        "División: Partes iguales → Porciones",
        "Entre: Ana → Ana y Luis",
        "Agregó una nota",
      ],
    });
  });

  it("does not repeat that the amounts of each person follow the total", () => {
    const payers = [
      [{ member_id: "ana", amount_minor: 30_000 }],
      [{ member_id: "ana", amount_minor: 35_000 }],
    ];
    const details = tell("expense.updated", {
      title: "Tacos",
      amount_minor: [30_000, 35_000],
      payers,
    }).details;
    expect(details).toEqual(["Monto: $300.00 → $350.00"]);
  });

  it("says so when the same people pay or owe other amounts", () => {
    const list = (value: number) => [
      { member_id: "ana", value },
      { member_id: "me", value: 1 },
    ];
    expect(tell("expense.updated", { title: "Tacos", payers: [list(1), list(2)] }).details).toEqual(
      ["Cambió cuánto pagó cada quien"],
    );
    expect(tell("expense.updated", { title: "Tacos", split: [list(1), list(2)] }).details).toEqual([
      "Cambió cuánto le toca a cada quien",
    ]);
    const note = (notes: (string | null)[]) =>
      tell("expense.updated", { title: "Tacos", notes }).details;
    expect(note(["a", null])).toEqual(["Quitó la nota"]);
    expect(note(["a", "b"])).toEqual(["Cambió la nota"]);
  });

  it("tells what happens to the ticket and to its items", () => {
    const items = (count: number, mark: string) => ({ count, mark });
    const changed = (changes: object) =>
      tell("expense.updated", { title: "Tacos", ...changes }).details;
    expect(changed({ receipt_path: [null, "playa/1.jpg"] })).toEqual(["Agregó la foto del ticket"]);
    expect(changed({ receipt_path: ["playa/1.jpg", "playa/2.jpg"] })).toEqual([
      "Cambió la foto del ticket",
    ]);
    expect(changed({ receipt_path: ["playa/1.jpg", null] })).toEqual(["Quitó la foto del ticket"]);
    expect(changed({ items: [items(2, "a"), items(2, "b")] })).toEqual([
      "Cambió los artículos o quién los pidió",
    ]);
    expect(changed({ extras: [{ discount: 3_000, tip: 1_000 }, { tip: 1_500 }] })).toEqual([
      "Descuento: $30.00 → $0.00",
      "Propina: $10.00 → $15.00",
    ]);
    expect(changed({ extras: [null, { tax: 1_600 }] })).toEqual(["Impuestos: $0.00 → $16.00"]);
    const byItem = { split_method: ["equal", "items"], items: [null, items(2, "a")] };
    expect(changed({ ...byItem, extras: [null, { tip: 1 }] })).toEqual([
      "División: Partes iguales → Por artículo",
    ]);
  });

  it("tells what happens to the Plan", () => {
    expect(tell("plan.created").title).toBe("Ana creó el Plan");
    expect(tell("plan.archived", {}, "me").title).toBe("Archivaste el Plan");
    expect(tell("plan.reopened").title).toBe("Ana reabrió el Plan");
    expect(tell("plan.trashed").title).toBe("Ana eliminó el Plan");
    expect(tell("plan.restored", {}, "me").title).toBe("Recuperaste el Plan");
    expect(
      tell("plan.updated", {
        name: ["Playa", "Costa"],
        emoji: ["🏖️", "🌊"],
        currency: ["MXN", "USD"],
      }),
    ).toEqual({
      topic: "plan",
      title: "Ana cambió el Plan",
      details: [
        "Nombre: Playa → Costa",
        "Emoji: 🏖️ → 🌊",
        expect.stringMatching(/^Moneda: peso mexicano → dólar/i),
      ],
    });
  });

  it("tells what happens to its members, also when it is you", () => {
    expect(tell("member.added", { name: "Abuela" }).title).toBe("Ana agregó a Abuela");
    expect(tell("member.renamed", { name: ["Abue", "Abuela"] }).details).toEqual([
      "Nombre: Abue → Abuela",
    ]);
    expect(tell("member.left", {}, "luis", "luis").title).toBe("Luis salió del Plan");
    expect(tell("member.left", {}, "me", "me").title).toBe("Saliste del Plan");
    expect(tell("member.removed", {}, "ana", "luis").title).toBe("Ana sacó del Plan a Luis");
    expect(tell("member.removed", {}, "me", "luis").title).toBe("Sacaste del Plan a Luis");
    expect(tell("member.deleted").title).toBe("Alguien eliminó su cuenta");

    const role = (next: string, actor: string, who: string) =>
      tell("member.role_changed", { role: next }, actor, who).title;
    expect(role("admin", "ana", "luis")).toBe("Ana hizo admin a Luis");
    expect(role("admin", "me", "luis")).toBe("Hiciste admin a Luis");
    expect(role("admin", "ana", "me")).toBe("Ana te hizo admin");
    expect(role("member", "ana", "luis")).toBe("Ana le quitó el rol de admin a Luis");
    expect(role("member", "me", "luis")).toBe("Le quitaste el rol de admin a Luis");
    expect(role("member", "ana", "me")).toBe("Ana te quitó el rol de admin");
    expect(role("member", "me", "me")).toBe("Dejaste de ser admin");

    const inherited = { role: "admin", inherited: true };
    expect(tell("member.role_changed", inherited, "luis", "luis").title).toBe(
      "Luis quedó como admin",
    );
    expect(tell("member.role_changed", inherited, "me", "me").title).toBe("Quedaste como admin");
  });

  it("tells who got in and who let them", () => {
    expect(tell("member.joined", {}, "ana", "luis")).toEqual({
      topic: "member",
      title: "Luis entró al Plan",
      details: ["Con el visto bueno de Ana"],
    });
    expect(tell("member.joined", { claimed: "Lucho" }, "me", "luis").details).toEqual([
      "Con tu visto bueno",
      "Tomó el lugar de Lucho",
    ]);
    expect(tell("member.joined", {}, "ana", "me").title).toBe("Entraste al Plan");
    expect(tell("member.joined", { invited_by: "Ana", claimed: "Lucho" }, "luis", "luis")).toEqual({
      topic: "member",
      title: "Luis entró al Plan",
      details: ["Por invitación de Ana", "Tomó el lugar de Lucho"],
    });
    expect(tell("invite.created", { days: 7 }, "me")).toEqual({
      topic: "invite",
      title: "Creaste un link de invitación",
      details: ["Dura 7 días"],
    });
    expect(tell("invite.created", { days: 1 }).details).toEqual(["Dura 1 día"]);
    expect(tell("invite.revoked").title).toBe("Ana canceló un link de invitación");
    expect(tell("invite.created", { days: 7, name: "La playa", max_people: 10 }, "me")).toEqual({
      topic: "invite",
      title: "Creaste el link «La playa»",
      details: ["Dura 7 días", "Para 10 personas"],
    });
    expect(tell("invite.revoked", { name: "La playa" }).title).toBe(
      "Ana canceló el link «La playa»",
    );
  });

  it("tells who was invited without a link", () => {
    expect(tell("person.invited", { name: "Mariel", claimed: "Mar" }, "me")).toEqual({
      topic: "invite",
      title: "Invitaste a Mariel",
      details: ["Para tomar el lugar de Mar"],
    });
    expect(tell("person.invited", { name: "Mariel" }).title).toBe("Ana invitó a Mariel");
    expect(tell("person.uninvited", { name: "Mariel" })).toEqual({
      topic: "invite",
      title: "Ana canceló la invitación de Mariel",
      details: [],
    });
  });

  it("tells what happens to a payment, and between whom", () => {
    const payment = { from: "luis", to: "me", amount_minor: 30_000 };
    expect(tell("settlement.created", payment, "luis")).toEqual({
      topic: "payment",
      title: "Luis registró un pago",
      details: ["Luis te pagó · $300.00"],
    });
    expect(tell("settlement.confirmed", payment, "me").title).toBe("Confirmaste un pago");
    expect(tell("settlement.rejected", payment, "me").title).toBe("No confirmaste un pago");
    expect(tell("settlement.cancelled", { ...payment, to: "ana" }, "luis")).toMatchObject({
      title: "Luis canceló un pago",
      details: ["Luis le pagó a Ana · $300.00"],
    });
  });

  it("tells what happens to a recurring expense", () => {
    const rent = { description: "Renta", amount_minor: 900_000, frequency: "monthly" };
    expect(tell("recurring.created", rent, "me")).toEqual({
      topic: "repeats",
      title: "Hiciste que «Renta» se repita",
      details: ["Cada mes", "$9,000.00"],
    });
    expect(tell("recurring.updated", { ...rent, frequency: "weekly" }).title).toBe(
      "Ana cambió el gasto recurrente «Renta»",
    );
    expect(tell("recurring.paused", { description: "Renta" }, "me")).toEqual({
      topic: "repeats",
      title: "Pausaste el gasto recurrente «Renta»",
      details: [],
    });
    expect(tell("recurring.resumed", { description: "Renta" }).title).toBe(
      "Ana reanudó el gasto recurrente «Renta»",
    );
    expect(tell("recurring.deleted", { description: "Renta" }, "luis")).toEqual({
      topic: "deleted",
      title: "Luis eliminó el gasto recurrente «Renta»",
      details: ["Los gastos que ya se anotaron se quedan"],
    });
  });

  it("tells what the daily task did on its own", () => {
    const rent = { description: "Renta", amount_minor: 900_000, frequency: "fortnightly" };
    expect(tell("recurring.ran", rent, null)).toEqual({
      topic: "added",
      title: "«Renta» se anotó solo",
      details: ["$9,000.00", "Se repite cada quincena"],
    });
    const stopped = (reason: string) =>
      tell("recurring.stopped", { description: "Renta", reason }, null).details;
    expect(
      tell("recurring.stopped", { description: "Renta", reason: "member_gone" }, null),
    ).toEqual({
      topic: "repeats",
      title: "«Renta» se pausó solo",
      details: ["Alguien que paga o participa ya no está en el Plan"],
    });
    expect(stopped("plan_archived")).toEqual(["El Plan está archivado"]);
    expect(stopped("failed")).toEqual(["No se pudo anotar. Revísalo en los ajustes y reanúdalo"]);
  });

  it("copes with the app itself and with actions it does not know yet", () => {
    expect(tell("plan.archived", {}, null).title).toBe("Ya Quedamos archivó el Plan");
    expect(tell("something.new").title).toBe("Ana hizo un cambio");
  });

  it("knows every action that the database writes down", () => {
    const folder = "supabase/migrations";
    const actions = readdirSync(folder).flatMap((file) =>
      [...readFileSync(`${folder}/${file}`, "utf8").matchAll(/'((?:\w+)\.(?:\w+))', '\w+'/g)].map(
        ([, action]) => action ?? "",
      ),
    );
    expect(actions.length).toBeGreaterThan(12);
    for (const action of actions) {
      let title = "";
      try {
        ({ title } = tell(action));
      } catch {
        // It asks for details that this test does not have: so it knows the action.
        continue;
      }
      expect(title, action).not.toContain("hizo un cambio");
    }
  });
});
