import { PhotoError, drawJpeg, openPhoto } from "@/lib/photos/jpeg";

/** Side of the stored photo, in pixels: sharp at 56 px even on a 4× screen. */
const PHOTO_SIDE = 256;
/** The bucket `avatars` rejects anything bigger. */
const MAX_STORED_BYTES = 100 * 1024;

/** The largest square in the middle of the photo. */
export function centeredSquare(width: number, height: number) {
  const side = Math.min(width, height);
  return { x: Math.floor((width - side) / 2), y: Math.floor((height - side) / 2), side };
}

/** Crops the photo to a square and shrinks it on the device. */
export async function preparePhoto(file: Blob): Promise<Blob> {
  const image = await openPhoto(file);
  const { x, y, side } = centeredSquare(image.width, image.height);
  const photo = await drawJpeg(image, {
    from: { x, y, width: side, height: side },
    width: PHOTO_SIDE,
    height: PHOTO_SIDE,
    maxBytes: MAX_STORED_BYTES,
  });
  image.close();
  if (!photo) throw new PhotoError("too-big");
  return photo;
}
