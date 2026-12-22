import { describe, expect, it } from "vitest";
import { moodFor, TRIP_PAYMENTS, TRIP_SHARE, TRIP_TOTAL } from "./trip";

describe("the trip of the landing page", () => {
  it("costs the same to everybody", () => {
    expect(TRIP_TOTAL).toBe(1_000_000);
    expect(TRIP_SHARE).toBe(250_000);
  });

  it("is settled with one payment less than people", () => {
    expect(TRIP_PAYMENTS).toEqual([
      { from: "Diego", to: "Ana", amountMinor: 150_000 },
      { from: "Sofía", to: "Ana", amountMinor: 130_000 },
      { from: "Luis", to: "Ana", amountMinor: 70_000 },
    ]);
  });

  it("cheers the ticket up with every payment", () => {
    expect([3, 2, 1, 0].map(moodFor)).toEqual(["owes", "calm", "almost", "settled"]);
  });
});
