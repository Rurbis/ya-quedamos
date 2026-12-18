import { cx } from "@/lib/cx";

// The check is cut out of the ticket (evenodd), so one color is enough on any background. Its outline
// is 1.5 px wider than it looks because the stroke that rounds the corners eats into it.
const TICKET =
  "M15 15Q15 8 22 8H43Q50 8 50 15V54l-4.375-4-4.375 4-4.375-4-4.375 4-4.375-4-4.375 4-4.375-4L15 54Z";
const CHECK =
  "M19.96 32.04 26.96 39.04A4.3 4.3 0 0 0 33.27 38.8L45.27 24.8A4.3 4.3 0 0 0 38.73 19.2L29.76 29.68 26.04 25.96A4.3 4.3 0 0 0 19.96 32.04Z";

/** The logo: a tilted ticket with a check cut out. Takes the color of the text around it. */
export function LogoMark({ className }: Readonly<{ className?: string }>) {
  return (
    <svg aria-hidden viewBox="0 0 64 64" className={cx("block shrink-0", className)}>
      <path
        d={`${TICKET}${CHECK}`}
        fill="currentColor"
        fillRule="evenodd"
        stroke="currentColor"
        strokeWidth={3}
        strokeLinejoin="round"
        transform="rotate(7 32 32)"
      />
    </svg>
  );
}
