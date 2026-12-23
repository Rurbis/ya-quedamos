import { describe, expect, it } from "vitest";
import { PLAN_TONES, planTone } from "./plan-tone";

const ids = Array.from({ length: 6_000 }, (_, index) => {
  const digits = index.toString(16).padStart(12, "0");
  return `7b1f6c1e-3d1a-4c55-9f0e-${digits}`;
});

describe("planTone", () => {
  it("is always the same for the same Plan", () => {
    for (const id of ids.slice(0, 50)) expect(planTone(id)).toBe(planTone(id));
  });

  it("uses every color about the same, also for ids that look alike", () => {
    const uses = PLAN_TONES.map((tone) => ids.filter((id) => planTone(id) === tone).length);
    for (const count of uses) {
      expect(count).toBeGreaterThan(800);
      expect(count).toBeLessThan(1_200);
    }
  });
});
