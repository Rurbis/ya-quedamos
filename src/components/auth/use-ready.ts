import { useEffectEvent, useLayoutEffect, useSyncExternalStore, type RefObject } from "react";

const neverChanges = () => () => undefined;

/**
 * False until the page reacts to the person. The screens to sign in arrive ready-made, so on a slow
 * phone their buttons can be seen for a moment before they work.
 */
export function useReady(): boolean {
  return useSyncExternalStore(
    neverChanges,
    () => true,
    () => false,
  );
}

/** Keeps what was written before the page was ready: React starts from an empty field and erases it. */
export function useEarlyText(
  input: RefObject<HTMLInputElement | null>,
  keep: (text: string) => void,
) {
  const keepEarlyText = useEffectEvent(() => {
    const text = input.current?.value;
    if (text) keep(text);
  });
  useLayoutEffect(() => keepEarlyText(), []);
}
