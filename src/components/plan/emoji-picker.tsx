import { useId } from "react";
import { PLAN_EMOJIS } from "@/lib/plans/emojis";

type EmojiPickerProps = {
  value: string;
  onValueChange: (emoji: string) => void;
};

/** The emoji of a Plan. Native radio buttons, so the arrow keys move through the grid. */
export function EmojiPicker({ value, onValueChange }: Readonly<EmojiPickerProps>) {
  const name = useId();
  return (
    <fieldset className="min-w-0">
      <legend className="mb-1.5 text-label text-ink">Emoji</legend>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(2.875rem,1fr))] gap-1.5">
        {PLAN_EMOJIS.map(({ emoji, name: label }) => (
          <label key={emoji} className="relative flex cursor-pointer">
            <input
              type="radio"
              name={name}
              value={emoji}
              checked={emoji === value}
              onChange={() => onValueChange(emoji)}
              className="peer sr-only"
            />
            <span
              aria-hidden
              className="yq-press flex h-12 w-full items-center justify-center rounded-md border-[1.5px] border-line text-[1.5rem] leading-none peer-checked:border-brand-ink peer-checked:bg-brand-tint peer-focus-visible:outline-[2.5px] peer-focus-visible:outline-offset-3 peer-focus-visible:outline-brand-ink"
            >
              {emoji}
            </span>
            <span className="sr-only">{label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
