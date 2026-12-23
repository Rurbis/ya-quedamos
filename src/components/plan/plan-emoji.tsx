/** The emoji of a Plan in a circle, for the rows of a list. The name next to it says which one it is. */
export function PlanEmoji({ children }: Readonly<{ children: string }>) {
  return (
    <span
      aria-hidden
      className="flex size-11 items-center justify-center rounded-full bg-panel text-[1.375rem]"
    >
      {children}
    </span>
  );
}
