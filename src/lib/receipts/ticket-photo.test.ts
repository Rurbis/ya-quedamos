import { readFileSync } from "node:fs";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { MAX_TICKET_BYTES, fitTicket } from "./ticket-photo";

describe("fitTicket", () => {
  it("shrinks the photo of a phone", () => {
    expect(fitTicket(3024, 4032)).toEqual({ width: 1341, height: 1788 });
    expect(fitTicket(4032, 3024)).toEqual({ width: 1788, height: 1341 });
  });

  it("keeps a long and narrow ticket wide enough to read it", () => {
    expect(fitTicket(1000, 4000)).toEqual({ width: 774, height: 3098 });
    expect(fitTicket(600, 6000)).toEqual({ width: 320, height: 3200 });
  });

  it("leaves a small photo as it is", () => {
    expect(fitTicket(600, 800)).toEqual({ width: 600, height: 800 });
  });

  it("never goes over the limits nor changes the shape", () => {
    const side = fc.integer({ min: 200, max: 12_000 });
    fc.assert(
      fc.property(side, side, (width, height) => {
        const fit = fitTicket(width, height);
        expect(fit.width * fit.height).toBeLessThanOrEqual(2_400_000);
        expect(Math.max(fit.width, fit.height)).toBeLessThanOrEqual(3200);
        expect(Math.min(fit.width, fit.height)).toBeGreaterThanOrEqual(1);
        // Rounding to whole pixels moves each side less than one.
        expect(Math.abs(fit.width - (fit.height * width) / height)).toBeLessThan(
          1 + width / height,
        );
      }),
    );
  });
});

it("fits in the bucket", () => {
  const migration = readFileSync("supabase/migrations/20261222100000_receipts.sql", "utf8");
  const limit = /'receipts', 'receipts', false, (\d+) \* 1024/.exec(migration)?.[1];
  expect(MAX_TICKET_BYTES).toBeLessThan(Number(limit) * 1024);
});
