/** Side of the stored photo, in pixels: sharp at 56 px even on a 4× screen. */
const PHOTO_SIDE = 256;
/** The bucket `avatars` rejects anything bigger. */
const MAX_STORED_BYTES = 100 * 1024;
/** Bigger files could use up the memory of a phone. */
const MAX_FILE_BYTES = 25 * 1024 * 1024;

export class PhotoError extends Error {
  constructor(readonly reason: "unreadable" | "too-big") {
    super(`Photo rejected: ${reason}`);
    this.name = "PhotoError";
  }
}

/** The largest square in the middle of the photo. */
export function centeredSquare(width: number, height: number) {
  const side = Math.min(width, height);
  return { x: Math.floor((width - side) / 2), y: Math.floor((height - side) / 2), side };
}

/** Throws PhotoError when the file cannot be a photo. */
export function checkPhotoFile({ type, size }: Pick<Blob, "type" | "size">): void {
  if (!type.startsWith("image/") || type === "image/svg+xml") throw new PhotoError("unreadable");
  if (size > MAX_FILE_BYTES) throw new PhotoError("too-big");
}

/**
 * Crops the photo to a square and shrinks it on the device. Drawing it again leaves behind everything
 * else the file had, such as the place where it was taken.
 */
export async function preparePhoto(file: Blob): Promise<Blob> {
  checkPhotoFile(file);
  let image: ImageBitmap;
  try {
    image = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    throw new PhotoError("unreadable");
  }

  const canvas = document.createElement("canvas");
  canvas.width = PHOTO_SIDE;
  canvas.height = PHOTO_SIDE;
  const context = canvas.getContext("2d");
  if (!context) throw new PhotoError("unreadable");
  // JPEG has no transparency: without this, a transparent PNG gets a black background.
  context.fillStyle = "white";
  context.fillRect(0, 0, PHOTO_SIDE, PHOTO_SIDE);
  context.imageSmoothingQuality = "high";
  const { x, y, side } = centeredSquare(image.width, image.height);
  context.drawImage(image, x, y, side, side, 0, 0, PHOTO_SIDE, PHOTO_SIDE);
  image.close();

  for (const quality of [0.88, 0.7, 0.5]) {
    const photo = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", quality),
    );
    if (photo && photo.size <= MAX_STORED_BYTES) return photo;
  }
  throw new PhotoError("too-big");
}
