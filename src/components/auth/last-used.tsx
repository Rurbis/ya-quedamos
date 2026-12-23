import { useId, useSyncExternalStore, type ReactElement } from "react";
import { cx } from "@/lib/cx";
import { readLastMethod, type SignInMethod } from "@/lib/auth/last-method";

const neverChanges = () => () => undefined;

/** How somebody last signed in on this device. Null in the page the server sends, which is for all. */
export function useLastMethod(): SignInMethod | null {
  return useSyncExternalStore(neverChanges, readLastMethod, () => null);
}

/**
 * Marks a button as the one used last time, with a tag over its corner. The button keeps its name and
 * gets the tag as its description, so it is the same one for whoever listens to the screen.
 */
export function LastUsed({
  when,
  above = false,
  children,
}: Readonly<{
  when: boolean;
  /** The tag goes over the middle, clear of the words: for a button without edges. */
  above?: boolean;
  children: (props: { "aria-describedby"?: string }) => ReactElement;
}>) {
  const id = useId();
  return (
    <div className="relative">
      {children(when ? { "aria-describedby": id } : {})}
      {when ? (
        <span
          id={id}
          className={cx(
            "yq-pop-in pointer-events-none absolute rounded-full bg-brand-tint px-2.5 py-0.5 text-micro font-semibold whitespace-nowrap text-brand-ink ring-2 ring-surface",
            above ? "inset-x-0 -top-4 mx-auto w-fit" : "-top-2.5 right-3",
          )}
        >
          Último usado
        </span>
      ) : null}
    </div>
  );
}
