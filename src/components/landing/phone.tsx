import type { ReactNode } from "react";
import { cx } from "@/lib/cx";

/** The size of the pictures that `npm run captures` takes: a phone of 390 × 844 at twice the size. */
const PICTURE = { width: 780, height: 1688 } as const;

const THEMES = ["light", "dark"] as const;

const pictureUrl = (name: string, theme: (typeof THEMES)[number]) =>
  `/landing/${name}-${theme}.webp`;

/** A picture of the app that follows the theme of the page (src/styles/landing.css). */
export function AppPicture({
  name,
  alt,
  first = false,
}: Readonly<{ name: string; alt: string; first?: boolean }>) {
  return THEMES.map((theme) => (
    // Already in its final size and format: there is nothing for an image service to do.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      key={theme}
      src={pictureUrl(name, theme)}
      alt={alt}
      {...PICTURE}
      loading="lazy"
      decoding={first ? "sync" : "async"}
      fetchPriority={first ? "high" : undefined}
      className={cx("h-auto w-full", `yq-in-${theme}`)}
    />
  ));
}

/** Asks early for the picture of the first screen. */
export function PreloadPicture({ name }: Readonly<{ name: string }>) {
  return THEMES.map((theme) => (
    <link
      key={theme}
      rel="preload"
      as="image"
      href={pictureUrl(name, theme)}
      media={`(prefers-color-scheme: ${theme})`}
      fetchPriority="high"
    />
  ));
}

/** The app inside a phone. */
export function Phone({
  className,
  children,
}: Readonly<{ className?: string; children: ReactNode }>) {
  return (
    <div className={cx("rounded-[15%/7.2%] bg-ticket-ink p-[3%]", className)}>
      <div className="overflow-hidden rounded-[12.5%/5.9%] bg-canvas">{children}</div>
    </div>
  );
}
