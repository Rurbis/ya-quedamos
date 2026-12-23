import { describe, expect, it } from "vitest";
import { describeTrashed, TRASH_DAYS } from "./trash";

describe("describeTrashed", () => {
  const trashedAt = "2026-12-01T10:00:00Z";
  const after = (days: number, hours = 0) =>
    new Date(Date.parse(trashedAt) + (days * 24 + hours) * 3_600_000);

  it("counts the days that are left", () => {
    expect(describeTrashed(trashedAt, after(0))).toBe(`Se borra en ${TRASH_DAYS} días`);
    expect(describeTrashed(trashedAt, after(0, 5))).toBe(`Se borra en ${TRASH_DAYS} días`);
    expect(describeTrashed(trashedAt, after(18))).toBe("Se borra en 12 días");
    expect(describeTrashed(trashedAt, after(29))).toBe("Se borra en 1 día");
  });

  it("waits for the daily task once they are over", () => {
    expect(describeTrashed(trashedAt, after(30))).toBe("Se borra hoy");
    expect(describeTrashed(trashedAt, after(30, 20))).toBe("Se borra hoy");
  });

  it("does not promise more than the limit when the clock of the device is behind", () => {
    expect(describeTrashed(trashedAt, after(-2))).toBe(`Se borra en ${TRASH_DAYS} días`);
  });
});
