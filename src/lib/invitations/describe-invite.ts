import { describeDay, nameDayInside, nameTime, toDay } from "@/lib/dates/format-date";
import type { Invite } from "./invitations";

/** How many people a link can let in: as many as fit in a Plan. */
export const MAX_INVITE_PEOPLE = 50;

/** The limit somebody wrote: null when they left it empty, and "wrong" when it cannot be one. */
export function readPeopleLimit(text: string): number | null | "wrong" {
  const clean = text.trim();
  if (clean === "") return null;
  const people = /^\d+$/.test(clean) ? Number(clean) : 0;
  return people >= 1 && people <= MAX_INVITE_PEOPLE ? people : "wrong";
}

export const countPeople = (people: number) => (people === 1 ? "1 persona" : `${people} personas`);

/** "hoy a las 5:32 p.m.", "el 17 de diciembre a la 1:05 p.m." */
function sayMoment(date: Date, now: Date): string {
  const article = date.getHours() % 12 === 1 ? "la" : "las";
  return `${nameDayInside(toDay(date), now)} a ${article} ${nameTime(date)}`;
}

function sayPeople(people: number, maxPeople: number | null): string {
  if (people === 0)
    return maxPeople === null ? "Nadie ha entrado" : `Para ${countPeople(maxPeople)}`;
  const verb = people === 1 ? "Entró" : "Entraron";
  return `${verb} ${maxPeople === null ? people : `${people} de ${maxPeople}`}`;
}

/** What tells a link from the others: its name if it has one, how it ends, who made it and when. */
export function describeInvite(
  { name, ending, creatorId, createdBy, createdAt, expiresAt, people, maxPeople }: Invite,
  myId: string,
  now: Date = new Date(),
): { title: string; details: string[]; /** To say which one a button cancels. */ which: string } {
  const ends = ending === null ? null : `Termina en ${ending}`;
  const made = creatorId === myId ? "Lo creaste" : `Lo creó ${createdBy}`;
  const expiry = `ence ${describeDay(new Date(expiresAt), now)}`;
  return {
    title: name ?? ends ?? "Link de invitación",
    details: [
      ...(name !== null && ends !== null ? [ends] : []),
      `${made} ${sayMoment(new Date(createdAt), now)}`,
      `V${expiry} · ${sayPeople(people, maxPeople)}`,
    ],
    which: name ? `«${name}»` : ending ? `que termina en ${ending}` : `que v${expiry}`,
  };
}

/** The link somebody used to ask, and whether accepting them goes past its limit. */
export type LinkUsed = {
  name: string | null;
  ending: string | null;
  maxPeople: number | null;
  isFull: boolean;
};

export function describeLinkUsed({ name, ending, maxPeople, isFull }: LinkUsed): string | null {
  const which = name ? `el link «${name}»` : ending ? `el link que termina en ${ending}` : null;
  if (isFull && maxPeople !== null) {
    const limit = `ya llegó a su límite de ${countPeople(maxPeople)}`;
    return `Usó ${which ?? "un link"}, que ${limit}. Puedes aceptar de todos modos.`;
  }
  return which && `Usó ${which}.`;
}
