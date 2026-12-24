import { describe, expect, it } from "vitest";
import {
  describeCreation,
  describeDay,
  groupByDay,
  nameDay,
  nameDayInside,
  nameTime,
  toDay,
} from "./format-date";

describe("describeDay", () => {
  const now = new Date(2026, 11, 19, 23, 50);

  it("uses the words people use for the closest days", () => {
    expect(describeDay(new Date(2026, 11, 19, 0, 5), now)).toBe("hoy");
    expect(describeDay(new Date(2026, 11, 20, 0, 5), now)).toBe("mañana");
  });

  it("names the others", () => {
    expect(describeDay(new Date(2026, 11, 26), now)).toBe("el 26 de diciembre");
    expect(describeDay(new Date(2027, 0, 1), now)).toBe("el 1 de enero");
  });

  it("is not fooled by the day the clocks change", () => {
    expect(describeDay(new Date(2026, 2, 9, 1), new Date(2026, 2, 8, 1))).toBe("mañana");
  });
});

describe("describeCreation", () => {
  const now = new Date(2026, 11, 19, 0, 10);

  it("is short, and only says the year of another one", () => {
    expect(describeCreation(new Date(2026, 11, 19, 0, 5), now)).toBe("Creado hoy");
    expect(describeCreation(new Date(2026, 11, 18, 23, 50), now)).toBe("Creado ayer");
    expect(describeCreation(new Date(2026, 11, 3), now)).toBe("Creado el 3 dic");
    expect(describeCreation(new Date(2026, 8, 30), now)).toBe("Creado el 30 sep");
    expect(describeCreation(new Date(2025, 11, 31), now)).toBe("Creado el 31 dic 2025");
  });
});

describe("days on the calendar", () => {
  const now = new Date(2026, 11, 19, 23, 50);

  it("are the ones of the person's own time zone", () => {
    expect(toDay(new Date(2026, 0, 5, 23, 59))).toBe("2026-01-05");
    expect(toDay(new Date(2026, 11, 19, 0, 0))).toBe("2026-12-19");
  });

  it("have a name", () => {
    expect(nameDay("2026-12-19", now)).toBe("Hoy");
    expect(nameDay("2026-12-18", now)).toBe("Ayer");
    expect(nameDay("2026-12-20", now)).toBe("Mañana");
    expect(nameDay("2026-12-17", now)).toBe("Jueves 17 de diciembre");
    expect(nameDay("2025-12-31", now)).toBe("31 de diciembre de 2025");
  });

  it("fit inside a sentence", () => {
    expect(nameDayInside("2026-12-19", now)).toBe("hoy");
    expect(nameDayInside("2026-12-18", now)).toBe("ayer");
    expect(nameDayInside("2026-12-17", now)).toBe("el 17 de diciembre");
    expect(nameDayInside("2025-12-31", now)).toBe("el 31 de diciembre de 2025");
  });

  it("have hours", () => {
    expect(nameTime(new Date(2026, 11, 19, 15, 5))).toMatch(/^3:05\sp\.\s?m\.$/);
  });
});

describe("groupByDay", () => {
  it("keeps the order and starts a group when the day changes", () => {
    const groups = groupByDay(["b2", "b1", "a1"], (item) => item.charAt(0));
    expect(groups).toEqual([
      { day: "b", items: ["b2", "b1"] },
      { day: "a", items: ["a1"] },
    ]);
    expect(groupByDay([], String)).toEqual([]);
  });
});
