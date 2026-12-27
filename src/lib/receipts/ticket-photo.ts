import type { NewTicket } from "@/lib/expenses/draft";
import { PhotoError, drawJpeg, openPhoto } from "@/lib/photos/jpeg";
import { drawMark } from "./photo-mark";

/*
 * The photo of a ticket, light enough for a phone with little signal and sharp enough to read it. What
 * counts is the whole area, not the longest side: a long and narrow ticket would end up illegible.
 */
const MAX_PIXELS = 2_400_000;
const MAX_SIDE = 3200;
/** Less than what the bucket `receipts` and the route that reads them accept. */
export const MAX_TICKET_BYTES = 400 * 1024;

/** The AI shrinks every photo to about this many pixels, whatever its size (ADR-0005). */
const AI_PIXELS = 650_000;
export const MAX_PARTS = 4;
/** How much of each part the next one repeats: a line cut by the edge of one is whole in the other. */
const OVERLAP = 0.12;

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

/**
 * Where to cut the stored photo, from top to bottom, so that the AI sees the letters larger. One that is
 * wider than tall stays whole: the ticket may be lying down, and cutting it would cut its lines.
 */
export function ticketParts(width: number, height: number): { y: number; height: number }[] {
  if (width >= height) return [{ y: 0, height }];
  const needed = Math.round((width * height * (1 + OVERLAP)) / AI_PIXELS);
  const count = Math.min(MAX_PARTS, Math.max(2, needed));
  const length = height / (count - (count - 1) * OVERLAP);
  return Array.from({ length: count }, (_, index) => {
    const y = Math.floor(index * length * (1 - OVERLAP));
    return { y, height: Math.min(height - y, Math.ceil(length)) };
  });
}

/** Throws PhotoError when it cannot be that light. */
async function drawLight(
  image: ImageBitmap,
  { width, height, ...drawing }: Parameters<typeof drawJpeg>[1],
): Promise<Blob> {
  // A photo full of detail, e.g. of a patterned tablecloth, may need to be smaller too.
  for (const shrink of [1, 0.75, 0.5]) {
    const photo = await drawJpeg(image, {
      ...drawing,
      width: Math.ceil(width * shrink),
      height: Math.ceil(height * shrink),
    });
    if (photo) return photo;
  }
  throw new PhotoError("too-big");
}

/** Shrinks the photo on the device. Throws PhotoError when it cannot be used. */
export async function prepareTicket(file: Blob): Promise<NewTicket> {
  const image = await openPhoto(file);
  try {
    const photo = await drawLight(image, {
      from: { x: 0, y: 0, width: image.width, height: image.height },
      ...fitTicket(image.width, image.height),
      maxBytes: MAX_TICKET_BYTES,
    });
    const mark = drawMark(image);
    return { id: crypto.randomUUID(), photo, ...(mark && { mark }) };
  } finally {
    image.close();
  }
}

/** What the AI gets from a photo that prepareTicket() made. All together weigh no more than it could. */
export async function cutTicket(photo: Blob): Promise<Blob[]> {
  const image = await openPhoto(photo);
  try {
    const { width } = image;
    const parts = ticketParts(width, image.height);
    if (parts.length === 1) return [photo];
    const maxBytes = MAX_TICKET_BYTES / parts.length;
    return await Promise.all(
      parts.map(({ y, height }) =>
        drawLight(image, { from: { x: 0, y, width, height }, width, height, maxBytes }),
      ),
    );
  } finally {
    image.close();
  }
}
