import { PhotoError, drawJpeg, openPhoto } from "@/lib/photos/jpeg";

/*
 * The photo of a ticket, light enough for a phone with little signal and sharp enough to read it. What
 * counts is the whole area, not the longest side: a long and narrow ticket would end up illegible.
 */
const MAX_PIXELS = 2_400_000;
const MAX_SIDE = 3200;
/** Less than what the bucket `receipts` and the route that reads them accept. */
export const MAX_TICKET_BYTES = 400 * 1024;

/** The size of the stored photo. One that is already small stays as it is. */
export function fitTicket(width: number, height: number) {
  const scale = Math.min(
    1,
    Math.sqrt(MAX_PIXELS / (width * height)),
    MAX_SIDE / Math.max(width, height),
  );
  return {
    width: Math.max(1, Math.floor(width * scale)),
    height: Math.max(1, Math.floor(height * scale)),
  };
}

/** Shrinks the photo on the device. Throws PhotoError when it cannot be used. */
export async function prepareTicket(file: Blob): Promise<Blob> {
  const image = await openPhoto(file);
  try {
    const size = fitTicket(image.width, image.height);
    const from = { x: 0, y: 0, width: image.width, height: image.height };
    // A photo full of detail, e.g. of a patterned tablecloth, may need to be smaller too.
    for (const shrink of [1, 0.75, 0.5]) {
      const photo = await drawJpeg(image, {
        from,
        width: Math.ceil(size.width * shrink),
        height: Math.ceil(size.height * shrink),
        maxBytes: MAX_TICKET_BYTES,
      });
      if (photo) return photo;
    }
  } finally {
    image.close();
  }
  throw new PhotoError("too-big");
}
