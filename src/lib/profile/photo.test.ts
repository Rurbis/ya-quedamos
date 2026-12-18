import { describe, expect, it } from "vitest";
import { PhotoError, centeredSquare, checkPhotoFile } from "./photo";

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

describe("checkPhotoFile", () => {
  const file = (type: string, size: number) => ({ type, size }) as Blob;

  it("accepts what a phone or a computer gives", () => {
    for (const type of ["image/jpeg", "image/png", "image/webp", "image/heic"]) {
      expect(() => checkPhotoFile(file(type, 5_000_000))).not.toThrow();
    }
  });

  it("rejects files that are not photos", () => {
    expect(() => checkPhotoFile(file("application/pdf", 1000))).toThrow(PhotoError);
    // A drawing can carry scripts inside, and nobody has a photo in this format.
    expect(() => checkPhotoFile(file("image/svg+xml", 1000))).toThrow(PhotoError);
    expect(() => checkPhotoFile(file("", 1000))).toThrow(PhotoError);
  });

  it("rejects huge files before opening them", () => {
    expect(() => checkPhotoFile(file("image/jpeg", 26 * 1024 * 1024))).toThrow(
      expect.objectContaining({ reason: "too-big" }),
    );
  });
});
