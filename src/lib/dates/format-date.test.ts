import { describe, expect, it } from "vitest";
import { describeDay } from "./format-date";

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
