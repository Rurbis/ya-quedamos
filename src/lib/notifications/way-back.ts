/*
 * Avisos opens from every screen, so its arrow goes back to the one where the person was. It is only
 * remembered while the app stays open.
 */

export type WayBack = { href: string; label: string };

const HOME: WayBack = { href: "/planes", label: "tus Planes" };

/** What each screen is called after "Regresar a". */
const PLACES: readonly (readonly [RegExp, string])[] = [
  [/^\/planes$/, HOME.label],
  [/^\/planes\/nuevo$/, "Nuevo Plan"],
  [/^\/planes\/[^/]+/, "tu Plan"],
  [/^\/amigos$/, "Amigos"],
  [/^\/ajustes$/, "Ajustes"],
];

/** Where the arrow goes from a path of the app with its query. */
export function describeWayBack(place: string | null): WayBack {
  if (place === null) return HOME;
  const path = place.split("?")[0] ?? "";
  const label = PLACES.find(([pattern]) => pattern.test(path))?.[1];
  return label === undefined ? HOME : { href: place, label };
}

let place: string | null = null;

/** Called when the person leaves a screen to look at Avisos. */
export function rememberPlace(path: string) {
  place = path;
}

export const wayBack = (): WayBack => describeWayBack(place);
