/*
 * Photos are shrunk on the device before they go anywhere. Drawing one again also leaves behind
 * everything else the file had, such as the place where it was taken.
 */

/** Without HEIC in the list, an iPhone turns its photos into JPEG by itself. */
export const PHOTO_TYPES = "image/jpeg,image/png,image/webp";

/** Bigger files could use up the memory of a phone. */
const MAX_FILE_BYTES = 25 * 1024 * 1024;

export class PhotoError extends Error {
  constructor(readonly reason: "unreadable" | "too-big") {
    super(`Photo rejected: ${reason}`);
    this.name = "PhotoError";
  }
}

const PROBLEMS: Record<PhotoError["reason"], string> = {
  unreadable: "No pudimos abrir ese archivo. Elige una foto JPG, PNG o WebP.",
  "too-big": "Esa foto pesa demasiado. Elige una de menos de 25 MB.",
};

/** Why a photo could not be used, in plain words. */
export const describePhotoProblem = (error: unknown): string =>
  PROBLEMS[error instanceof PhotoError ? error.reason : "unreadable"];

/** Throws PhotoError when the file cannot be a photo. */
export function checkPhotoFile({ type, size }: Pick<Blob, "type" | "size">): void {
  if (!type.startsWith("image/") || type === "image/svg+xml") throw new PhotoError("unreadable");
  if (size > MAX_FILE_BYTES) throw new PhotoError("too-big");
}

/** The photo the right way up. Close it when it is not needed any more. */
export async function openPhoto(file: Blob): Promise<ImageBitmap> {
  checkPhotoFile(file);
  try {
    return await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    throw new PhotoError("unreadable");
  }
}

type Drawing = {
  from: { x: number; y: number; width: number; height: number };
  width: number;
  height: number;
  maxBytes: number;
};

/** A piece of the photo at another size, as light as it has to be. Null when it cannot be that light. */
export async function drawJpeg(
  image: ImageBitmap,
  { from, width, height, maxBytes }: Drawing,
): Promise<Blob | null> {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) throw new PhotoError("unreadable");
  // JPEG has no transparency: without this, a transparent PNG gets a black background.
  context.fillStyle = "white";
  context.fillRect(0, 0, width, height);
  context.imageSmoothingQuality = "high";
  context.drawImage(image, from.x, from.y, from.width, from.height, 0, 0, width, height);

  for (const quality of [0.88, 0.7, 0.5]) {
    const photo = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", quality),
    );
    if (photo && photo.size <= maxBytes) return photo;
  }
  return null;
}
