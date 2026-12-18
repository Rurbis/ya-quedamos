import { describe, expect, it } from "vitest";
import { MAX_NAME_LENGTH, cleanDisplayName, findNameProblem } from "./display-name";

describe("cleanDisplayName", () => {
  it("removes the spaces that are not seen", () => {
    expect(cleanDisplayName("  Ana   García ")).toBe("Ana García");
    expect(cleanDisplayName("Ana\u00a0García\n")).toBe("Ana García");
  });

  it("keeps accents, hyphens and emoji whole", () => {
    expect(cleanDisplayName("Sofía Núñez-Ruiz 👩‍🚀")).toBe("Sofía Núñez-Ruiz 👩‍🚀");
    // An "n" followed by a separate tilde is the same letter.
    expect(cleanDisplayName("Nun\u0303ez")).toBe("Nuñez");
  });

  it("removes characters that hide or turn around the text", () => {
    expect(cleanDisplayName("Ana\u202eaicraG\u200b")).toBe("AnaaicraG");
    expect(cleanDisplayName("\ufeffAna\u0000")).toBe("Ana");
    expect(cleanDisplayName("Ana \u200b García")).toBe("Ana García");
  });
});

describe("findNameProblem", () => {
  it("accepts from 1 to 40 characters", () => {
    expect(findNameProblem("A")).toBeNull();
    expect(findNameProblem("ñ".repeat(MAX_NAME_LENGTH))).toBeNull();
    expect(findNameProblem("ñ".repeat(MAX_NAME_LENGTH + 1))).toBe("long");
  });

  it("counts an emoji as Postgres does, not as JavaScript does", () => {
    expect(findNameProblem("🙂".repeat(MAX_NAME_LENGTH))).toBeNull();
  });

  it("asks for a name when nothing would be seen", () => {
    expect(findNameProblem("")).toBe("empty");
    expect(findNameProblem(cleanDisplayName(" \u200b "))).toBe("empty");
    expect(findNameProblem("\u200d")).toBe("empty");
  });
});
