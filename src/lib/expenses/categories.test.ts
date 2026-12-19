import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { CATEGORY_IDS, guessCategory, isCategory } from "./categories";

describe("the categories", () => {
  it("are the same ones that the database accepts", () => {
    const migration = readFileSync("supabase/migrations/20261220100000_ledger.sql", "utf8");
    const rule = /expenses_category_known check \(\s*category in \(([^)]+)\)/.exec(migration)?.[1];
    expect([...(rule ?? "").matchAll(/'(\w+)'/g)].map(([, id]) => id)).toEqual([...CATEGORY_IDS]);
  });

  it("are told apart from any other text", () => {
    expect(isCategory("food")).toBe(true);
    expect(isCategory("casino")).toBe(false);
  });
});

describe("guessCategory", () => {
  it.each([
    ["Tacos al pastor", "food"],
    ["CAFÉ de la mañana", "food"],
    ["Carne asada", "food"],
    ["Despensa", "groceries"],
    ["Súper", "groceries"],
    ["uber al aeropuerto", "transport"],
    ["Boletos de avión", "transport"],
    ["Gasolina", "fuel"],
    ["Cabaña, una noche", "lodging"],
    ["Boletos para el concierto", "fun"],
    ["Recibo de la luz", "services"],
    ["Renta de diciembre", "rent"],
    ["Regalo de Dani", "shopping"],
    ["Farmacia", "health"],
  ])("reads %j as %s", (description, category) => {
    expect(guessCategory(description)).toBe(category);
  });

  it("goes with the first word it knows", () => {
    expect(guessCategory("Cena en el hotel")).toBe("food");
    expect(guessCategory("Hotel con desayuno")).toBe("lodging");
  });

  it("prefers the longest words when two start together", () => {
    expect(guessCategory("Renta de coche")).toBe("transport");
    expect(guessCategory("Mercado Libre")).toBe("shopping");
    expect(guessCategory("Uber Eats")).toBe("food");
    expect(guessCategory("Gas")).toBe("services");
  });

  it("does not see words inside others", () => {
    expect(guessCategory("Panteras")).toBeNull();
    expect(guessCategory("Gastos varios")).toBeNull();
    expect(guessCategory("")).toBeNull();
  });
});
