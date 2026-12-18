import { useSyncExternalStore } from "react";
import { HOME_PATH, readReturnPath } from "@/lib/auth/return-path";

const neverChanges = () => () => undefined;

/**
 * The screen to go to after signing in. Read from the address once the page is in the browser, so the
 * server can still send the whole screen ready-made (useSearchParams would leave it blank).
 */
export function useReturnPath(): string {
  return useSyncExternalStore(
    neverChanges,
    () => readReturnPath(window.location.search),
    () => HOME_PATH,
  );
}
