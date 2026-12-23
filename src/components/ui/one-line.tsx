"use client";

import { cx } from "@/lib/cx";

/** One watcher for every line on the screen: there can be hundreds of names. */
let watcher: ResizeObserver | undefined;

const measure = (line: HTMLElement) =>
  line.toggleAttribute("data-cut", line.scrollWidth > line.clientWidth + 1);

function watch(line: HTMLElement | null) {
  if (!line) return;
  watcher ??= new ResizeObserver((entries) => {
    for (const { target } of entries) if (target instanceof HTMLElement) measure(target);
  });
  // The box changes with the screen, and the text with its words or its letters.
  const text = line.firstElementChild;
  for (const part of text ? [line, text] : [line]) watcher.observe(part);
  measure(line);
  return () => {
    for (const part of text ? [line, text] : [line]) watcher?.unobserve(part);
  };
}

/**
 * A name or an email that never takes a second line: when it does not fit, its end fades out, which
 * says that it goes on. Screen readers get all of it. With very large letters it wraps (max-xs).
 */
export function OneLine({
  children,
  className,
}: Readonly<{ children: string; className?: string }>) {
  return (
    // Whoever has a mouse reads the rest by resting it here.
    <span ref={watch} title={children} className={cx("yq-one-line", className)}>
      <span>{children}</span>
    </span>
  );
}
