import { describe, expect, it } from "vitest";
import { centeredSquare } from "./photo";

describe("centeredSquare", () => {
  it("keeps the middle of a tall and of a wide photo", () => {
    expect(centeredSquare(3000, 4000)).toEqual({ x: 0, y: 500, side: 3000 });
    expect(centeredSquare(4000, 3000)).toEqual({ x: 500, y: 0, side: 3000 });
  });

  it("keeps all of a square one", () => {
    expect(centeredSquare(512, 512)).toEqual({ x: 0, y: 0, side: 512 });
  });

  it("uses whole pixels", () => {
    expect(centeredSquare(101, 50)).toEqual({ x: 25, y: 0, side: 50 });
  });
});
