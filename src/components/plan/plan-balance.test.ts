import { describe, expect, it } from "vitest";
import {
  describeBalance,
  describeMissing,
  describeSettled,
  describeWaiting,
  describeStanding,
  planMood,
  planTone,
} from "./plan-balance";

describe("describeBalance", () => {
  it("says who owes whom, and never calls a zero a debt", () => {
    expect(describeBalance(125_000)).toEqual({ label: "Te deben", tone: "brand" });
    expect(describeBalance(-48_050)).toEqual({ label: "Debes", tone: "negative" });
    expect(describeBalance(0)).toEqual({ label: "Saldo del Plan", tone: "brand" });
  });
});

describe("the card of a Plan", () => {
  it("says the balance with a color and with words", () => {
    const card = (amountMinor: number) => [planTone(amountMinor), describeStanding(amountMinor)];
    expect(card(1)).toEqual(["owed", "Te deben"]);
    expect(card(-1)).toEqual(["owes", "Debes"]);
    expect(card(0)).toEqual(["even", "Estás a mano"]);
  });
});

describe("planMood", () => {
  it("is worried only when you owe", () => {
    expect(planMood(-64_000, 3)).toBe("owes");
    expect(planMood(125_000, 2)).toBe("calm");
    expect(planMood(77_000, 1)).toBe("almost");
  });

  it("celebrates when no payment is missing", () => {
    expect(planMood(0, 0)).toBe("settled");
  });

  it("does not celebrate a Plan that has no expenses", () => {
    expect(planMood(0, 0, false)).toBe("calm");
  });

  it("stays calm when others still owe each other", () => {
    expect(planMood(0, 2)).toBe("calm");
  });
});

describe("the words under a balance", () => {
  it("agree in number", () => {
    expect(describeMissing(2)).toBe("Faltan 2 pagos");
    expect(describeMissing(1)).toBe("Falta 1 pago");
    expect(describeMissing(0)).toBe("¡Ya quedaron!");
    expect(describeSettled(3, 6)).toBe("3 de 6 ya quedaron");
    expect(describeSettled(1, 6)).toBe("1 de 6 ya quedó");
    expect(describeSettled(6, 6)).toBe("Todos están a mano");
  });

  it("say what waits for an answer, short for the card and whole for screen readers", () => {
    expect(describeWaiting(0, 0)).toBeNull();
    expect(describeWaiting(1, 0)).toEqual({
      count: 1,
      short: "1 por confirmar",
      full: "1 pago por confirmar",
    });
    expect(describeWaiting(3, 0)?.full).toBe("3 pagos por confirmar");
    expect(describeWaiting(0, 1)).toEqual({
      count: 1,
      short: "1 quiere unirse",
      full: "1 persona quiere unirse",
    });
    expect(describeWaiting(0, 2)).toMatchObject({
      short: "2 quieren unirse",
      full: "2 personas quieren unirse",
    });
    expect(describeWaiting(2, 1)).toEqual({
      count: 3,
      short: "3 por contestar",
      full: "2 pagos por confirmar y 1 persona quiere unirse",
    });
  });

  it("say that there is nothing to settle yet", () => {
    expect(describeMissing(0, false)).toBe("Sin gastos todavía");
    expect(describeSettled(1, 1, false)).toBe("1 persona");
    expect(describeSettled(6, 6, false)).toBe("6 personas");
  });
});
