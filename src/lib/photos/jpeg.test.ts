import { describe, expect, it } from "vitest";
import { PhotoError, checkPhotoFile, describePhotoProblem } from "./jpeg";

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

it("says what to do about a photo that does not work", () => {
  expect(describePhotoProblem(new PhotoError("too-big"))).toContain("25 MB");
  expect(describePhotoProblem(new PhotoError("unreadable"))).toContain("JPG, PNG o WebP");
  expect(describePhotoProblem(new TypeError("boom"))).toContain("JPG, PNG o WebP");
});
