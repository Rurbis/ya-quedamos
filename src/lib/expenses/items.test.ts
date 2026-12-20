import { describe, expect, it } from "vitest";
import { cleanItemName, nameWithUnits, newItem, separateUnits, sumItems, unitsOf } from "./items";

describe("the name of an item", () => {
  it("is stored clean and short enough", () => {
    expect(cleanItemName("  TACO   PASTOR\u200b ")).toBe("TACO PASTOR");
    expect(cleanItemName("a".repeat(80))).toHaveLength(60);
    expect(cleanItemName(`${"a".repeat(59)} b`)).toBe("a".repeat(59));
    expect([...cleanItemName("🌮".repeat(80))]).toHaveLength(60);
  });

  it("says how many there are", () => {
    expect(nameWithUnits("Cerveza", 3)).toBe("3 × Cerveza");
    expect(nameWithUnits("Cerveza", 1)).toBe("Cerveza");
    expect(unitsOf("3 × Cerveza")).toBe(3);
    expect(unitsOf("3 x Cerveza")).toBe(3);
    expect(unitsOf("12 × Huevo")).toBe(12);
  });

  it("does not take any number for an amount of things", () => {
    for (const name of ["Cerveza", "7up", "3 quesos", "0 × Aire", "355 × ml", "2×1 en tacos"]) {
      expect(unitsOf(name), name).toBe(1);
    }
  });
});

describe("separateUnits", () => {
  it("makes one item of each thing without losing centavos", () => {
    const beers = newItem({ name: "3 × Cerveza", amountMinor: 10_000, memberIds: ["ana"] });
    const separate = separateUnits(beers);
    expect(separate.map(({ name, amountMinor }) => [name, amountMinor])).toEqual([
      ["Cerveza", 3_334],
      ["Cerveza", 3_333],
      ["Cerveza", 3_333],
    ]);
    expect(sumItems(separate)).toBe(10_000);
    expect(separate.every(({ memberIds }) => memberIds.includes("ana"))).toBe(true);
    expect(new Set(separate.map(({ id }) => id)).size).toBe(3);
  });
});
