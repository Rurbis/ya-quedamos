import { describe, expect, it } from "vitest";
import { initials, memberColor, MEMBER_COLORS } from "./initials";

describe("initials", () => {
  it("takes the first letter of the first two words", () => {
    expect(initials("Ana García")).toBe("AG");
    expect(initials("José María López")).toBe("JM");
  });

  it("uses one letter for a single word, in capitals", () => {
    expect(initials("ana")).toBe("A");
  });

  it("ignores extra spaces", () => {
    expect(initials("  Luis   Pérez  ")).toBe("LP");
  });

  it("keeps accented letters and the ñ", () => {
    expect(initials("Ñoño Álvarez")).toBe("ÑÁ");
  });

  it("does not split an emoji in half", () => {
    expect(initials("🦊 Zorro")).toBe("🦊Z");
  });

  it("falls back to a question mark for an empty name", () => {
    expect(initials("   ")).toBe("?");
  });
});

describe("memberColor", () => {
  it("assigns colors in order of arrival and wraps after six", () => {
    expect(memberColor(0)).toBe(MEMBER_COLORS[0]);
    expect(memberColor(5)).toBe(MEMBER_COLORS[5]);
    expect(memberColor(6)).toBe(MEMBER_COLORS[0]);
  });

  it("never fails on an unexpected index", () => {
    expect(MEMBER_COLORS).toContain(memberColor(-1));
    expect(MEMBER_COLORS).toContain(memberColor(2.5));
  });
});
