import { useEffect, useSyncExternalStore } from "react";
import { unsavedTickets, type UnsavedTickets } from "@/lib/receipts/unsaved-tickets";

const NONE: UnsavedTickets = new Map();

/** The tickets on this device that are not an expense yet, by the id of the membership. */
export function useUnsavedTickets(): UnsavedTickets {
  useEffect(() => void unsavedTickets.load(), []);
  return useSyncExternalStore(unsavedTickets.subscribe, unsavedTickets.read, () => NONE);
}
